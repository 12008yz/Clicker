import type { Prisma } from "@prisma/client";
import {
  DEFAULT_SEASON_TIERS,
  SEASON_PREMIUM_STARS,
  type SeasonClaimTierResponse,
  type SeasonCurrentResponse,
  type SeasonTierDef,
  type SeasonTierView,
  type SeasonTrack,
  seasonPremiumSku,
  seasonXpFromCoins,
} from "@tapforge/shared";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { ensureCosmeticsSeeded } from "./cosmetics-seed.js";
import { toGameProfileForUser } from "./boost.js";

const SEASON_TITLE = "Сезон Кузницы";

function tierDefsFromJson(raw: unknown): SeasonTierDef[] {
  if (!Array.isArray(raw)) return DEFAULT_SEASON_TIERS;
  return raw as SeasonTierDef[];
}

async function findActiveSeason(now = new Date()) {
  return prisma.season.findFirst({
    where: {
      active: true,
      startsAt: { lte: now },
      endsAt: { gt: now },
    },
    orderBy: { startsAt: "desc" },
  });
}

async function deactivateEndedSeasons(now = new Date()): Promise<void> {
  const ended = await prisma.season.findMany({
    where: { active: true, endsAt: { lte: now } },
    select: { id: true },
  });
  for (const row of ended) {
    await prisma.season.update({
      where: { id: row.id },
      data: { active: false },
    });
    await prisma.boostCatalog.updateMany({
      where: { sku: seasonPremiumSku(row.id) },
      data: { active: false },
    });
  }
}

export async function ensureActiveSeason(): Promise<void> {
  const now = new Date();
  await deactivateEndedSeasons(now);

  const current = await findActiveSeason(now);
  if (current) {
    await syncSeasonCatalog(current);
    return;
  }

  const durationSec = env.STAGE_SEASON_SECONDS ?? 30 * 24 * 60 * 60;
  const startsAt = now;
  const endsAt = new Date(now.getTime() + durationSec * 1000);
  const id = `season-${startsAt.getTime()}`;

  const season = await prisma.season.create({
    data: {
      id,
      title: SEASON_TITLE,
      startsAt,
      endsAt,
      premiumStarsPrice: SEASON_PREMIUM_STARS,
      tierDefs: DEFAULT_SEASON_TIERS,
      active: true,
    },
  });

  // Гонка двух запросов: оставляем только свежий сезон активным.
  const rivals = await prisma.season.findMany({
    where: { active: true, id: { not: season.id } },
    select: { id: true },
  });
  for (const rival of rivals) {
    await prisma.season.update({
      where: { id: rival.id },
      data: { active: false },
    });
    await prisma.boostCatalog.updateMany({
      where: { sku: seasonPremiumSku(rival.id) },
      data: { active: false },
    });
  }

  await syncSeasonCatalog(season);
}

async function syncSeasonCatalog(season: {
  id: string;
  premiumStarsPrice: number;
  endsAt: Date;
}): Promise<void> {
  const sku = seasonPremiumSku(season.id);
  const durationSec = Math.max(
    60,
    Math.floor((season.endsAt.getTime() - Date.now()) / 1000),
  );
  await prisma.boostCatalog.upsert({
    where: { sku },
    create: {
      sku,
      starsPrice: season.premiumStarsPrice,
      durationSec,
      title: "Season Pass (премиум)",
      description:
        "Премиум-награды сезона TapForge. Монеты за активность остаются бесплатными.",
      active: true,
    },
    update: {
      starsPrice: season.premiumStarsPrice,
      durationSec,
      title: "Season Pass (премиум)",
      description:
        "Премиум-награды сезона TapForge. Монеты за активность остаются бесплатными.",
      active: true,
    },
  });
}

async function ensureUserProgress(userId: string, seasonId: string) {
  return prisma.userSeasonProgress.upsert({
    where: { userId_seasonId: { userId, seasonId } },
    create: { userId, seasonId },
    update: {},
  });
}

function buildTierViews(
  defs: SeasonTierDef[],
  seasonXp: number,
  premiumUnlocked: boolean,
  claimed: Set<string>,
): SeasonTierView[] {
  return defs.map((def) => {
    const unlocked = seasonXp >= def.xpRequired;
    const freeKey = `${def.tier}:free`;
    const premKey = `${def.tier}:premium`;
    const freeClaimed = claimed.has(freeKey);
    const premiumClaimed = claimed.has(premKey);
    return {
      tier: def.tier,
      xpRequired: def.xpRequired,
      freeReward: def.free ?? null,
      premiumReward: def.premium ?? null,
      freeClaimed,
      premiumClaimed,
      freeClaimable: unlocked && !freeClaimed && Boolean(def.free),
      premiumClaimable:
        premiumUnlocked && unlocked && !premiumClaimed && Boolean(def.premium),
    };
  });
}

async function resolveActiveSeason() {
  await ensureActiveSeason();
  return findActiveSeason();
}

export async function getSeasonCurrent(
  userId: string,
): Promise<SeasonCurrentResponse> {
  await ensureCosmeticsSeeded();
  const season = await resolveActiveSeason();
  if (!season) {
    return { season: null, progress: null, tiers: [] };
  }

  const progress = await ensureUserProgress(userId, season.id);
  const claims = await prisma.seasonTierClaim.findMany({
    where: { userId, seasonId: season.id },
  });
  const claimSet = new Set(claims.map((c) => `${c.tierIndex}:${c.track}`));
  const defs = tierDefsFromJson(season.tierDefs);

  return {
    season: {
      id: season.id,
      title: season.title,
      startsAt: season.startsAt.toISOString(),
      endsAt: season.endsAt.toISOString(),
      premiumSku: seasonPremiumSku(season.id),
      premiumStars: season.premiumStarsPrice,
    },
    progress: {
      seasonXp: progress.seasonXp,
      premiumUnlocked: progress.premiumUnlocked,
    },
    tiers: buildTierViews(
      defs,
      progress.seasonXp,
      progress.premiumUnlocked,
      claimSet,
    ),
  };
}

export async function grantSeasonPremium(
  userId: string,
  seasonId: string,
  db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<void> {
  // После оплаты Stars всегда выдаём pass по seasonId из SKU,
  // даже если сезон только что закончился между invoice и webhook.
  const season = await db.season.findUnique({ where: { id: seasonId } });
  if (!season) return;

  await db.userSeasonProgress.upsert({
    where: { userId_seasonId: { userId, seasonId } },
    create: { userId, seasonId, premiumUnlocked: true },
    update: { premiumUnlocked: true },
  });
}

export async function addSeasonXpFromCoins(
  userId: string,
  coins: bigint,
  db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<void> {
  const gain = seasonXpFromCoins(coins);
  if (gain <= 0) return;

  await ensureActiveSeason();
  const season = await findActiveSeason();
  if (!season) return;

  await db.userSeasonProgress.upsert({
    where: { userId_seasonId: { userId, seasonId: season.id } },
    create: { userId, seasonId: season.id, seasonXp: gain },
    update: { seasonXp: { increment: gain } },
  });
}

async function applyTierReward(
  tx: Prisma.TransactionClient,
  userId: string,
  reward: { coins?: number; cosmeticId?: string },
): Promise<void> {
  if (reward.coins && reward.coins > 0) {
    await tx.profile.update({
      where: { userId },
      data: { coins: { increment: BigInt(reward.coins) } },
    });
  }
  if (reward.cosmeticId) {
    await tx.userCosmetic.upsert({
      where: {
        userId_cosmeticId: { userId, cosmeticId: reward.cosmeticId },
      },
      create: { userId, cosmeticId: reward.cosmeticId },
      update: {},
    });
  }
}

export async function claimSeasonTier(
  userId: string,
  tierIndex: number,
  track: SeasonTrack,
): Promise<SeasonClaimTierResponse | { error: string }> {
  if (track !== "free" && track !== "premium") {
    return { error: "invalid_track" };
  }

  await ensureCosmeticsSeeded();
  const season = await resolveActiveSeason();
  if (!season) return { error: "no_active_season" };

  const defs = tierDefsFromJson(season.tierDefs);
  const def = defs.find((d) => d.tier === tierIndex);
  if (!def) return { error: "tier_not_found" };

  const reward = track === "free" ? def.free : def.premium;
  if (!reward) return { error: "no_reward" };

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${userId} FOR UPDATE`;

    await tx.userSeasonProgress.upsert({
      where: { userId_seasonId: { userId, seasonId: season.id } },
      create: { userId, seasonId: season.id },
      update: {},
    });
    const progress = await tx.userSeasonProgress.findUnique({
      where: { userId_seasonId: { userId, seasonId: season.id } },
    });
    if (!progress) return { error: "no_progress" as const };

    if (progress.seasonXp < def.xpRequired) {
      return { error: "insufficient_xp" as const };
    }
    if (track === "premium" && !progress.premiumUnlocked) {
      return { error: "premium_locked" as const };
    }

    const existing = await tx.seasonTierClaim.findUnique({
      where: {
        userId_seasonId_tierIndex_track: {
          userId,
          seasonId: season.id,
          tierIndex,
          track,
        },
      },
    });
    if (existing) return { error: "already_claimed" as const };

    await tx.seasonTierClaim.create({
      data: { userId, seasonId: season.id, tierIndex, track },
    });
    await applyTierReward(tx, userId, reward);

    const profile = await tx.profile.findUnique({ where: { userId } });
    if (!profile) return { error: "no_profile" as const };

    const claims = await tx.seasonTierClaim.findMany({
      where: { userId, seasonId: season.id },
    });
    const claimSet = new Set(claims.map((c) => `${c.tierIndex}:${c.track}`));

    return {
      track,
      tier: tierIndex,
      profile: await toGameProfileForUser(userId, profile, tx),
      progress: {
        seasonXp: progress.seasonXp,
        premiumUnlocked: progress.premiumUnlocked,
      },
      tiers: buildTierViews(
        defs,
        progress.seasonXp,
        progress.premiumUnlocked,
        claimSet,
      ),
    };
  });

  if ("error" in result) return result;
  return {
    ...result,
    profile: { coins: result.profile.coins },
  };
}
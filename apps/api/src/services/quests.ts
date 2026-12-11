import {
  gameDateFromKey,
  gameDateKey,
  questTemplateById,
  questTemplatesForDay,
  type QuestClaimResponse,
  type QuestsTodayResponse,
  type QuestTodayItem,
  type CosmeticItem,
  type QuestKind,
} from "@tapforge/shared";
import type { Prisma } from "@prisma/client";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { toGameProfileForUser } from "./boost.js";
import { ensureCosmeticsSeeded } from "./cosmetics-seed.js";
import { addSeasonXpFromCoins } from "./season.js";

export { ensureCosmeticsSeeded };

function todayKey(now = new Date()): string {
  return gameDateKey(now, env.GAME_TIMEZONE);
}

function progressForKind(
  activity: {
    clicks: number;
    coinsEarned: bigint;
    maxComboTier: number;
    syncCount: number;
  },
  kind: QuestKind,
): number {
  switch (kind) {
    case "clicks":
      return activity.clicks;
    case "coins_earned":
      return Number(activity.coinsEarned);
    case "max_combo_tier":
      return activity.maxComboTier;
    case "sync_count":
      return activity.syncCount;
    default:
      return 0;
  }
}

async function ensureActivity(
  db: Prisma.TransactionClient | typeof prisma,
  userId: string,
  gameDate: Date,
) {
  return db.dailyActivity.upsert({
    where: { userId_gameDate: { userId, gameDate } },
    create: { userId, gameDate },
    update: {},
  });
}

async function ensureClaimRows(
  db: Prisma.TransactionClient | typeof prisma,
  userId: string,
  gameDate: Date,
  templateIds: string[],
) {
  for (const templateId of templateIds) {
    await db.dailyQuestProgress.upsert({
      where: {
        userId_gameDate_templateId: { userId, gameDate, templateId },
      },
      create: { userId, gameDate, templateId },
      update: {},
    });
  }
}

export async function recordDailyLogin(userId: string, now = new Date()): Promise<void> {
  const key = todayKey(now);
  const gameDate = gameDateFromKey(key);
  const existing = await prisma.dailyLogin.findUnique({
    where: { userId_gameDate: { userId, gameDate } },
    select: { userId: true },
  });
  if (existing) return;
  try {
    await prisma.dailyLogin.create({ data: { userId, gameDate } });
  } catch (e: unknown) {
    const code =
      e && typeof e === "object" && "code" in e ? String((e as { code: string }).code) : "";
    if (code !== "P2002") throw e;
  }
}

export type QuestActivityPatch = {
  clicks?: number;
  coinsEarned?: bigint;
  comboTier?: number;
  sync?: boolean;
};

async function applyQuestActivityPatch(
  tx: Prisma.TransactionClient,
  userId: string,
  patch: QuestActivityPatch,
  gameDate: Date,
): Promise<void> {
  await ensureActivity(tx, userId, gameDate);
  const data: Prisma.DailyActivityUpdateInput = {};
  if (patch.clicks != null && patch.clicks > 0) {
    data.clicks = { increment: patch.clicks };
  }
  if (patch.coinsEarned != null && patch.coinsEarned > 0n) {
    data.coinsEarned = { increment: patch.coinsEarned };
  }
  if (patch.sync) data.syncCount = { increment: 1 };

  if (Object.keys(data).length > 0) {
    await tx.dailyActivity.update({
      where: { userId_gameDate: { userId, gameDate } },
      data,
    });
  }

  if (patch.comboTier != null) {
    await tx.$executeRaw`
      UPDATE daily_activity
      SET max_combo_tier = GREATEST(max_combo_tier, ${patch.comboTier})
      WHERE user_id = ${userId} AND game_date = ${gameDate}::date
    `;
  }
}

/** Запись daily_activity для топа и квестов. Внутри tx клика/sync — одна транзакция с монетами. */
export async function recordQuestActivity(
  userId: string,
  patch: QuestActivityPatch,
  opts?: { now?: Date; tx?: Prisma.TransactionClient },
): Promise<void> {
  const now = opts?.now ?? new Date();
  const key = todayKey(now);
  const gameDate = gameDateFromKey(key);

  try {
    if (opts?.tx) {
      await applyQuestActivityPatch(opts.tx, userId, patch, gameDate);
      return;
    }
    await prisma.$transaction(async (tx) => {
      await applyQuestActivityPatch(tx, userId, patch, gameDate);
    });
  } catch (err) {
    if (opts?.tx) throw err;
    /* автономный вызов не должен ронять клик/sync */
  }
}

function buildQuestList(
  templates: ReturnType<typeof questTemplatesForDay>,
  activity: {
    clicks: number;
    coinsEarned: bigint;
    maxComboTier: number;
    syncCount: number;
  },
  claims: Map<string, { claimedAt: Date | null; pointsAwarded: number }>,
): QuestTodayItem[] {
  return templates.map((t) => {
    const progress = progressForKind(activity, t.kind);
    const claim = claims.get(t.id);
    const completed = progress >= t.target;
    return {
      templateId: t.id,
      title: t.title,
      description: t.description,
      kind: t.kind,
      target: t.target,
      progress: Math.min(progress, t.target),
      completed,
      claimed: Boolean(claim?.claimedAt),
      rewardCoins: t.rewardCoins,
      rewardQuestPoints: t.rewardQuestPoints,
    };
  });
}

export async function getQuestsToday(userId: string): Promise<QuestsTodayResponse> {
  const key = todayKey();
  const gameDate = gameDateFromKey(key);
  const templates = questTemplatesForDay(key);
  const templateIds = templates.map((t) => t.id);

  await ensureActivity(prisma, userId, gameDate);
  await ensureClaimRows(prisma, userId, gameDate, templateIds);

  const [activity, claims, login, pointsAgg] = await Promise.all([
    prisma.dailyActivity.findUniqueOrThrow({
      where: { userId_gameDate: { userId, gameDate } },
    }),
    prisma.dailyQuestProgress.findMany({
      where: { userId, gameDate, templateId: { in: templateIds } },
    }),
    prisma.dailyLogin.findUnique({
      where: { userId_gameDate: { userId, gameDate } },
    }),
    prisma.dailyQuestProgress.aggregate({
      where: { userId, gameDate, claimedAt: { not: null } },
      _sum: { pointsAwarded: true },
    }),
  ]);

  const claimMap = new Map(
    claims.map((c) => [
      c.templateId,
      { claimedAt: c.claimedAt, pointsAwarded: c.pointsAwarded },
    ]),
  );

  return {
    gameDate: key,
    dailyLogin: Boolean(login),
    questPointsToday: pointsAgg._sum.pointsAwarded ?? 0,
    quests: buildQuestList(templates, activity, claimMap),
  };
}

export async function claimQuest(
  userId: string,
  templateId: string,
): Promise<QuestClaimResponse | { error: string }> {
  const template = questTemplateById(templateId);
  if (!template) return { error: "unknown_quest" };

  const key = todayKey();
  const gameDate = gameDateFromKey(key);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${userId} FOR UPDATE`;

    const profile = await tx.profile.findUnique({ where: { userId } });
    if (!profile) return { error: "profile_not_found" };

    await ensureActivity(tx, userId, gameDate);
    await ensureClaimRows(tx, userId, gameDate, [templateId]);

    const activity = await tx.dailyActivity.findUniqueOrThrow({
      where: { userId_gameDate: { userId, gameDate } },
    });
    const progress = progressForKind(activity, template.kind);
    if (progress < template.target) return { error: "quest_incomplete" };

    const row = await tx.dailyQuestProgress.findUnique({
      where: {
        userId_gameDate_templateId: { userId, gameDate, templateId },
      },
    });
    if (!row) return { error: "quest_not_found" };
    if (row.claimedAt) return { error: "already_claimed" };

    await tx.dailyQuestProgress.update({
      where: { id: row.id },
      data: {
        claimedAt: new Date(),
        pointsAwarded: template.rewardQuestPoints,
      },
    });

    const rewardCoins = BigInt(template.rewardCoins);
    const updated = await tx.profile.update({
      where: { userId },
      data: { coins: profile.coins + rewardCoins },
    });
    await addSeasonXpFromCoins(userId, rewardCoins, tx);

    const pointsAgg = await tx.dailyQuestProgress.aggregate({
      where: { userId, gameDate, claimedAt: { not: null } },
      _sum: { pointsAwarded: true },
    });

    return {
      templateId,
      rewardCoins: String(template.rewardCoins),
      rewardQuestPoints: template.rewardQuestPoints,
      questPointsToday: pointsAgg._sum.pointsAwarded ?? 0,
      profile: await toGameProfileForUser(userId, updated, tx),
    };
  });
}

export async function listCosmetics(userId: string): Promise<CosmeticItem[]> {
  await ensureCosmeticsSeeded();
  const [catalog, owned] = await Promise.all([
    prisma.cosmetic.findMany({ orderBy: { id: "asc" } }),
    prisma.userCosmetic.findMany({ where: { userId } }),
  ]);
  const ownMap = new Map(owned.map((o) => [o.cosmeticId, o]));

  return catalog.map((c) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    kind: c.kind,
    owned: ownMap.has(c.id),
    equipped: ownMap.get(c.id)?.equipped ?? false,
  }));
}
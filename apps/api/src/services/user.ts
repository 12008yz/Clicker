import type { TelegramWebAppUser } from "../auth/telegram-init-data.js";
import { prisma } from "../lib/prisma.js";
import {
  comboStateEffective,
  effectiveEnergyMax,
  energyBoostMods,
  streakFireTier,
  type MeResponse,
} from "@tapforge/shared";
import { getActiveBoosts } from "./boost.js";
import { getChestStatus } from "./chest.js";
import { isDoubleDayActive } from "./game-config-runtime.js";
import { recordDailyLogin } from "./quests.js";
import { processPendingStartParam } from "./referral.js";
import { isReferralStartParam } from "./start-param.js";
import { isAppAdminTelegramId } from "./app-admin.js";
import { signupMilestoneStatus } from "./signup-milestone.js";

function toMeResponse(
  user: {
    id: string;
    telegramId: bigint;
    username: string | null;
    firstName: string | null;
    photoUrl: string | null;
    profile: {
      coins: bigint;
      earnRemainderMilli: number;
      diamonds: bigint;
      level: number;
      xp: bigint;
      energy: number;
      energyMax: number;
      lastActiveAt: Date | null;
      lastSyncAt: Date | null;
      comboStreak: number;
      lastClickRequestAt: Date | null;
      streakDays: number;
    };
  },
  boosts: MeResponse["boosts"],
  extras: Pick<MeResponse, "doubleDayActive" | "chest" | "equippedCosmetics">,
  energyMods = energyBoostMods(boosts),
  signupMilestone?: MeResponse["signupMilestone"],
): MeResponse {
  return {
    user: {
      id: user.id,
      telegramId: user.telegramId.toString(),
      username: user.username,
      firstName: user.firstName,
      photoUrl: user.photoUrl,
      isAdmin: isAppAdminTelegramId(user.telegramId),
    },
    profile: {
      coins: user.profile.coins.toString(),
      earnRemainderMilli: user.profile.earnRemainderMilli,
      diamonds: user.profile.diamonds.toString(),
      level: user.profile.level,
      xp: user.profile.xp.toString(),
      energy: Math.min(
        user.profile.energy,
        effectiveEnergyMax(user.profile.energyMax, energyMods),
      ),
      energyMax: effectiveEnergyMax(user.profile.energyMax, energyMods),
      lastActiveAt: user.profile.lastActiveAt?.toISOString() ?? null,
      lastSyncAt: user.profile.lastSyncAt?.toISOString() ?? null,
      streakDays: user.profile.streakDays,
      streakFireTier: streakFireTier(user.profile.streakDays),
    },
    boosts,
    combo: comboStateEffective(
      user.profile.comboStreak,
      user.profile.lastClickRequestAt?.getTime() ?? null,
    ),
    ...extras,
    ...(signupMilestone ? { signupMilestone } : {}),
  };
}

async function loadMeExtras(userId: string) {
  const [doubleDayActive, chest, equipped] = await Promise.all([
    isDoubleDayActive(),
    getChestStatus(userId),
    prisma.userCosmetic.findMany({
      where: { userId, equipped: true },
      include: { cosmetic: true },
    }),
  ]);
  return {
    doubleDayActive,
    chest,
    equippedCosmetics: equipped.map((e) => ({
      id: e.cosmetic.id,
      title: e.cosmetic.title,
      kind: e.cosmetic.kind,
    })),
  };
}

export async function upsertUserFromTelegram(
  tg: TelegramWebAppUser,
  startParam: string | null,
) {
  const telegramId = BigInt(tg.id);

  const photoUrl = tg.photo_url?.trim() || null;

  const user = await prisma.user.upsert({
    where: { telegramId },
    create: {
      telegramId,
      username: tg.username ?? null,
      firstName: tg.first_name ?? null,
      photoUrl,
      pendingStartParam: startParam,
      profile: { create: {} },
    },
    update: {
      username: tg.username ?? null,
      firstName: tg.first_name ?? null,
      ...(photoUrl ? { photoUrl } : {}),
      // ref_* только при первом создании аккаунта; иначе старые игроки попадают в referrals
      ...(startParam !== null && !isReferralStartParam(startParam)
        ? { pendingStartParam: startParam }
        : {}),
    },
    include: { profile: true },
  });

  if (!user.profile) {
    await prisma.profile.create({ data: { userId: user.id } });
    return prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      include: { profile: true },
    });
  }

  return user;
}

export async function getMeByUserId(userId: string): Promise<MeResponse | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      telegramId: true,
      username: true,
      firstName: true,
      photoUrl: true,
      bannedAt: true,
      fraudSuspect: true,
      pendingStartParam: true,
      signupGramBonusGrantedAt: true,
      profile: true,
    },
  });
  if (!user || user.bannedAt || !user.profile) return null;
  if (user.pendingStartParam) {
    await processPendingStartParam(userId, user.pendingStartParam);
  }
  await recordDailyLogin(userId);
  const boosts = await getActiveBoosts(userId);
  const extras = await loadMeExtras(userId);
  let milestone: MeResponse["signupMilestone"];
  if (user.signupGramBonusGrantedAt) {
    milestone = signupMilestoneStatus(
      user.profile.totalClicks,
      user.signupGramBonusGrantedAt,
    );
  } else if (!user.fraudSuspect) {
    milestone = signupMilestoneStatus(user.profile.totalClicks, null);
  }
  return toMeResponse(
    { ...user, profile: user.profile },
    boosts,
    extras,
    energyBoostMods(boosts),
    milestone,
  );
}

export async function ensureMockUser(): Promise<MeResponse> {
  const telegramId = BigInt(9_000_000_001);
  const user = await upsertUserFromTelegram(
    {
      id: Number(telegramId),
      first_name: "Dev",
      username: "dev_player",
    },
    null,
  );
  if (!user.profile) throw new Error("profile_missing");
  const userFull = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: {
      signupGramBonusGrantedAt: true,
      profile: { select: { totalClicks: true } },
    },
  });
  await recordDailyLogin(user.id);
  const boosts = await getActiveBoosts(user.id);
  const extras = await loadMeExtras(user.id);
  const milestone = signupMilestoneStatus(
    userFull.profile?.totalClicks ?? 0,
    userFull.signupGramBonusGrantedAt,
  );
  return toMeResponse(
    {
      id: user.id,
      telegramId: user.telegramId,
      username: user.username,
      firstName: user.firstName,
      photoUrl: user.photoUrl,
      profile: user.profile,
    },
    boosts,
    extras,
    energyBoostMods(boosts),
    milestone,
  );
}
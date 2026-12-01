import type { TelegramWebAppUser } from "../auth/telegram-init-data.js";
import { prisma } from "../lib/prisma.js";
import { comboStateFromStreak, type MeResponse } from "@tapforge/shared";
import { getActiveBoosts } from "./boost.js";
import { recordDailyLogin } from "./quests.js";

function toMeResponse(
  user: {
    id: string;
    telegramId: bigint;
    username: string | null;
    firstName: string | null;
    profile: {
      coins: bigint;
      level: number;
      xp: bigint;
      energy: number;
      energyMax: number;
      lastActiveAt: Date | null;
      lastSyncAt: Date | null;
      comboStreak: number;
    };
  },
  boosts: MeResponse["boosts"],
): MeResponse {
  return {
    user: {
      id: user.id,
      telegramId: user.telegramId.toString(),
      username: user.username,
      firstName: user.firstName,
    },
    profile: {
      coins: user.profile.coins.toString(),
      level: user.profile.level,
      xp: user.profile.xp.toString(),
      energy: user.profile.energy,
      energyMax: user.profile.energyMax,
      lastActiveAt: user.profile.lastActiveAt?.toISOString() ?? null,
      lastSyncAt: user.profile.lastSyncAt?.toISOString() ?? null,
    },
    boosts,
    combo: comboStateFromStreak(user.profile.comboStreak),
  };
}

export async function upsertUserFromTelegram(
  tg: TelegramWebAppUser,
  startParam: string | null,
) {
  const telegramId = BigInt(tg.id);

  const user = await prisma.user.upsert({
    where: { telegramId },
    create: {
      telegramId,
      username: tg.username ?? null,
      firstName: tg.first_name ?? null,
      pendingStartParam: startParam,
      profile: { create: {} },
    },
    update: {
      username: tg.username ?? null,
      firstName: tg.first_name ?? null,
      ...(startParam !== null ? { pendingStartParam: startParam } : {}),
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
    include: { profile: true },
  });
  if (!user || user.bannedAt || !user.profile) return null;
  await recordDailyLogin(userId);
  const boosts = await getActiveBoosts(userId);
  return toMeResponse({ ...user, profile: user.profile }, boosts);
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
  await recordDailyLogin(user.id);
  const boosts = await getActiveBoosts(user.id);
  return toMeResponse(
    {
      id: user.id,
      telegramId: user.telegramId,
      username: user.username,
      firstName: user.firstName,
      profile: user.profile,
    },
    boosts,
  );
}
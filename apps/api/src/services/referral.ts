import {
  REFERRAL_REWARD_COSMETIC_ID,
  REFERRAL_REWARD_STREAK_DAYS,
  REFERRAL_REWARDS_MAX_PER_MONTH,
  REFERRAL_START_PREFIX,
  type ReferralInviteStatus,
  type ReferralLinkResponse,
  type ReferralMeResponse,
} from "@tapforge/shared";
import { gameDateFromKey, gameDateKey } from "@tapforge/shared";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { parseClanChatKey, parseReferrerId } from "./start-param.js";
import { ensureCosmeticsSeeded } from "./cosmetics-seed.js";

const REFERRAL_HINT =
  "Приведи друга — получите косметику, когда друг будет играть несколько дней подряд.";

function refereeDisplayName(user: {
  firstName: string | null;
  username: string | null;
}): string {
  const name = user.firstName?.trim();
  if (name) return name;
  if (user.username) return `@${user.username}`;
  return "Игрок";
}

function inviteStatus(
  rewardedAt: Date | null,
  streakDays: number,
): ReferralInviteStatus {
  if (rewardedAt) return "rewarded";
  if (streakDays >= REFERRAL_REWARD_STREAK_DAYS) return "qualified";
  return "pending";
}

export async function getReferralMe(userId: string): Promise<ReferralMeResponse> {
  await ensureCosmeticsSeeded();
  const cosmetic = await prisma.cosmetic.findUnique({
    where: { id: REFERRAL_REWARD_COSMETIC_ID },
    select: { title: true },
  });

  const [rows, invitedTotal, rewardsThisMonth] = await Promise.all([
    prisma.referral.findMany({
      where: { referrerId: userId },
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        referee: {
          select: {
            firstName: true,
            username: true,
            profile: { select: { streakDays: true } },
          },
        },
      },
    }),
    prisma.referral.count({ where: { referrerId: userId } }),
    referrerRewardsThisMonth(userId),
  ]);

  return {
    invitedTotal,
    rewardsThisMonth,
    rewardsMaxPerMonth: REFERRAL_REWARDS_MAX_PER_MONTH,
    rewardStreakDays: REFERRAL_REWARD_STREAK_DAYS,
    rewardTitle: cosmetic?.title ?? "Рамка: Союзник",
    invites: rows.map((r) => {
      const streakDays = r.referee.profile?.streakDays ?? 0;
      return {
        id: r.id,
        displayName: refereeDisplayName(r.referee),
        joinedAt: r.createdAt.toISOString(),
        streakDays,
        status: inviteStatus(r.rewardedAt, streakDays),
        rewardedAt: r.rewardedAt?.toISOString() ?? null,
      };
    }),
  };
}

export async function getReferralLink(userId: string): Promise<ReferralLinkResponse> {
  const startParam = `${REFERRAL_START_PREFIX}${userId}`;
  const webAppUrl = `${env.WEBAPP_URL}${env.WEBAPP_URL.includes("?") ? "&" : "?"}tgWebAppStartParam=${encodeURIComponent(startParam)}`;
  const botStartUrl = env.BOT_USERNAME
    ? `https://t.me/${env.BOT_USERNAME}?start=${encodeURIComponent(startParam)}`
  : null;

  return {
    startParam,
    botStartUrl,
    webAppUrl,
    hint: REFERRAL_HINT,
  };
}

export async function tryBindReferralFromPending(
  refereeId: string,
  pendingStartParam: string | null,
): Promise<boolean> {
  const referrerId = parseReferrerId(pendingStartParam);
  if (!referrerId || referrerId === refereeId) return false;

  const referrer = await prisma.user.findUnique({
    where: { id: referrerId },
    select: { id: true, bannedAt: true },
  });
  if (!referrer || referrer.bannedAt) return false;

  const existing = await prisma.referral.findUnique({
    where: { refereeId },
  });
  if (existing) return false;

  try {
    await prisma.referral.create({
      data: { referrerId, refereeId },
    });
    const profile = await prisma.profile.findUnique({
      where: { userId: refereeId },
      select: { streakDays: true },
    });
    if (profile) {
      await tryRewardReferrerForReferee(refereeId, profile.streakDays);
    }
    return true;
  } catch {
    return false;
  }
}

/** Первое число текущего месяца в игровом TZ (Europe/Moscow). */
function monthStartGame(now = new Date()): Date {
  const key = gameDateKey(now, env.GAME_TIMEZONE);
  return gameDateFromKey(`${key.slice(0, 7)}-01`);
}

async function referrerRewardsThisMonth(referrerId: string): Promise<number> {
  const from = monthStartGame();
  return prisma.referral.count({
    where: {
      referrerId,
      rewardedAt: { gte: from },
    },
  });
}

/** Награда рефереру, когда у друга streak ≥ 3 дней. */
export async function tryRewardReferrerForReferee(
  refereeId: string,
  refereeStreakDays: number,
): Promise<void> {
  if (refereeStreakDays < REFERRAL_REWARD_STREAK_DAYS) return;

  const row = await prisma.referral.findUnique({
    where: { refereeId },
  });
  if (!row || row.rewardedAt) return;

  const rewards = await referrerRewardsThisMonth(row.referrerId);
  if (rewards >= REFERRAL_REWARDS_MAX_PER_MONTH) return;

  await ensureCosmeticsSeeded();

  const granted = await prisma.$transaction(async (tx) => {
    const current = await tx.referral.findUnique({ where: { refereeId } });
    if (!current || current.rewardedAt) return false;

    const monthCount = await tx.referral.count({
      where: {
        referrerId: current.referrerId,
        rewardedAt: { gte: monthStartGame() },
      },
    });
    if (monthCount >= REFERRAL_REWARDS_MAX_PER_MONTH) return false;

    await tx.referral.update({
      where: { id: current.id },
      data: { rewardedAt: new Date() },
    });

    await tx.userCosmetic.upsert({
      where: {
        userId_cosmeticId: {
          userId: current.referrerId,
          cosmeticId: REFERRAL_REWARD_COSMETIC_ID,
        },
      },
      create: {
        userId: current.referrerId,
        cosmeticId: REFERRAL_REWARD_COSMETIC_ID,
      },
      update: {},
    });
    return true;
  });

  void granted;
}

export async function processPendingStartParam(
  userId: string,
  pendingStartParam: string | null,
): Promise<void> {
  if (!pendingStartParam) return;

  if (parseReferrerId(pendingStartParam)) {
    await tryBindReferralFromPending(userId, pendingStartParam);
  }

  const clanKey = parseClanChatKey(pendingStartParam);
  if (clanKey) {
    const { tryJoinClanByChatKey } = await import("./clan.js");
    await tryJoinClanByChatKey(userId, clanKey);
  }

  await prisma.user.update({
    where: { id: userId },
    data: { pendingStartParam: null },
  });
}
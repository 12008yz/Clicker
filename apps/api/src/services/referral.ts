import {
  REFERRAL_REWARD_CASE_LABEL,
  REFERRAL_REWARD_STREAK_DAYS,
  REFERRAL_REWARDS_MAX_PER_MONTH,
  REFERRAL_START_PREFIX,
  REFERRAL_TAP_COMMISSION_RATE,
  refereeEligibleForNewReferral,
  type ReferralInviteStatus,
  type ReferralLinkResponse,
  type ReferralMeResponse,
} from "@tapforge/shared";
import { gameDateFromKey, gameDateKey } from "@tapforge/shared";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { parseClanChatKey, parseReferrerId } from "./start-param.js";
import { getPendingReferralCase } from "./referral-case.js";

const REFERRAL_HINT =
  "Приведи нового игрока: когда он соберёт серию 3 дня — вы оба получите призовой кейс. Плюс 0,2% с его тапов вам навсегда. Уже играющие по ссылке не засчитываются.";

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
  const [rows, invitedTotal, rewardsThisMonth, pendingCase] = await Promise.all([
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
    getPendingReferralCase(userId),
  ]);

  return {
    invitedTotal,
    rewardsThisMonth,
    rewardsMaxPerMonth: REFERRAL_REWARDS_MAX_PER_MONTH,
    rewardStreakDays: REFERRAL_REWARD_STREAK_DAYS,
    rewardTitle: REFERRAL_REWARD_CASE_LABEL,
    referralTapCommissionPercent: REFERRAL_TAP_COMMISSION_RATE * 100,
    pendingCase,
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

  const profile = await prisma.profile.findUnique({
    where: { userId: refereeId },
    select: {
      streakDays: true,
      totalClicks: true,
      coins: true,
      diamonds: true,
      lastActiveAt: true,
    },
  });
  if (!profile || !refereeEligibleForNewReferral(profile)) return false;

  try {
    await prisma.referral.create({
      data: { referrerId, refereeId },
    });
    await tryRewardReferrerForReferee(refereeId, profile.streakDays);
    return true;
  } catch {
    return false;
  }
}

function monthStartGame(now = new Date()): Date {
  const key = gameDateKey(now, env.GAME_TIMEZONE);
  return gameDateFromKey(`${key.slice(0, 7)}-01`);
}

async function referrerRewardsThisMonth(referrerId: string): Promise<number> {
  const from = monthStartGame();
  return prisma.referralCaseGrant.count({
    where: {
      userId: referrerId,
      role: "referrer",
      createdAt: { gte: from },
    },
  });
}

/** Кейсы обоим, когда у друга streak ≥ 3 дней. */
export async function tryRewardReferrerForReferee(
  refereeId: string,
  refereeStreakDays: number,
): Promise<void> {
  if (refereeStreakDays < REFERRAL_REWARD_STREAK_DAYS) return;

  const row = await prisma.referral.findUnique({
    where: { refereeId },
  });
  if (!row || row.rewardedAt) return;

  await prisma.$transaction(async (tx) => {
    const current = await tx.referral.findUnique({ where: { refereeId } });
    if (!current || current.rewardedAt) return;

    const monthCount = await tx.referralCaseGrant.count({
      where: {
        userId: current.referrerId,
        role: "referrer",
        createdAt: { gte: monthStartGame() },
      },
    });
    const referrerGetsCase =
      monthCount < REFERRAL_REWARDS_MAX_PER_MONTH;

    await tx.referral.update({
      where: { id: current.id },
      data: { rewardedAt: new Date() },
    });

    const grants: {
      referralId: string;
      userId: string;
      role: string;
    }[] = [
      {
        referralId: current.id,
        userId: current.refereeId,
        role: "referee",
      },
    ];
    if (referrerGetsCase) {
      grants.push({
        referralId: current.id,
        userId: current.referrerId,
        role: "referrer",
      });
    }

    await tx.referralCaseGrant.createMany({
      data: grants,
      skipDuplicates: true,
    });
  });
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
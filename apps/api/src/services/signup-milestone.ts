import type { LootReward, SignupMilestoneStatus } from "@tapforge/shared";
import {
  SIGNUP_MILESTONE_CLICKS,
  SIGNUP_MILESTONE_LOOT_SOURCE,
  signupMilestoneLootReward,
} from "@tapforge/shared";
import type { Prisma } from "@prisma/client";

export function signupMilestoneStatus(
  totalClicks: number,
  grantedAt: Date | null,
): SignupMilestoneStatus {
  return {
    clicks: totalClicks,
    target: SIGNUP_MILESTONE_CLICKS,
    completed: grantedAt != null,
  };
}

/** Один раз: ваучер 0.1 GRAM в loot_wins. Возвращает приз, если выдали в этом вызове. */
export async function tryGrantSignupMilestoneBonus(
  tx: Prisma.TransactionClient,
  userId: string,
  totalClicksAfterBatch: number,
): Promise<LootReward | null> {
  if (totalClicksAfterBatch < SIGNUP_MILESTONE_CLICKS) return null;

  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { bannedAt: true, fraudSuspect: true, signupGramBonusGrantedAt: true },
  });
  if (
    !user ||
    user.bannedAt ||
    user.fraudSuspect ||
    user.signupGramBonusGrantedAt
  ) {
    return null;
  }

  const claimed = await tx.user.updateMany({
    where: {
      id: userId,
      signupGramBonusGrantedAt: null,
      bannedAt: null,
      fraudSuspect: false,
    },
    data: { signupGramBonusGrantedAt: new Date() },
  });
  if (claimed.count === 0) return null;

  const reward = signupMilestoneLootReward();
  await tx.lootWin.create({
    data: {
      userId,
      source: SIGNUP_MILESTONE_LOOT_SOURCE,
      rewardKind: reward.kind,
      rewardTitle: reward.title,
      voucherId: reward.voucherId ?? null,
      coinsAwarded: null,
      diamondsSpent: 0,
    },
  });

  return reward;
}
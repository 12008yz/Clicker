import { settleReferralTapCommission } from "@tapforge/shared";
import type { Prisma } from "@prisma/client";

/** 0.2% монет с тапов приглашённого (только POST /game/click). */
export async function creditReferrerTapCommission(
  tx: Prisma.TransactionClient,
  refereeUserId: string,
  earnedFromTaps: bigint,
): Promise<void> {
  if (earnedFromTaps <= 0n) return;

  const link = await tx.referral.findUnique({
    where: { refereeId: refereeUserId },
    select: {
      referrerId: true,
      referrer: { select: { bannedAt: true } },
      referee: { select: { bannedAt: true, fraudSuspect: true } },
    },
  });
  if (!link || link.referrer.bannedAt) return;
  if (link.referee.bannedAt || link.referee.fraudSuspect) return;

  const referrerId = link.referrerId;
  await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${referrerId} FOR UPDATE`;

  const refProfile = await tx.profile.findUnique({
    where: { userId: referrerId },
  });
  if (!refProfile) return;

  const { payout, acc } = settleReferralTapCommission(
    earnedFromTaps,
    refProfile.referralCommissionAcc,
  );
  if (payout <= 0n && acc === refProfile.referralCommissionAcc) return;

  await tx.profile.update({
    where: { userId: referrerId },
    data: {
      coins: refProfile.coins + payout,
      referralCommissionAcc: acc,
    },
  });
}
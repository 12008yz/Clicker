import { randomBytes } from "node:crypto";
import {
  isWelcomeCaseAvailableToday,
  LOOT_CASE_REFERRAL_ID,
  LOOT_REFERRAL_MILESTONE_SOURCE,
  rollReferralCase,
  type ReferralCaseOpenResponse,
  type ReferralCaseRole,
  type ReferralPendingCase,
} from "@tapforge/shared";
import { prisma } from "../lib/prisma.js";
import { applyLootReward } from "./loot.js";

function secureRnd(): number {
  const buf = randomBytes(6);
  return buf.readUIntBE(0, 6) / 2 ** 48;
}

function displayName(user: {
  firstName: string | null;
  username: string | null;
}): string {
  const name = user.firstName?.trim();
  if (name) return name;
  if (user.username) return `@${user.username}`;
  return "Игрок";
}

export async function getPendingReferralCase(
  userId: string,
): Promise<ReferralPendingCase | null> {
  const grant = await prisma.referralCaseGrant.findFirst({
    where: { userId, openedAt: null },
    orderBy: { createdAt: "desc" },
    include: {
      referral: {
        include: {
          referrer: { select: { firstName: true, username: true } },
          referee: { select: { firstName: true, username: true } },
        },
      },
    },
  });

  if (!grant) return null;
  const role = grant.role as ReferralCaseRole;
  if (role !== "referrer" && role !== "referee") return null;

  const counterpartyName =
    role === "referrer"
      ? displayName(grant.referral.referee)
      : displayName(grant.referral.referrer);

  return {
    referralId: grant.referralId,
    caseId: LOOT_CASE_REFERRAL_ID,
    role,
    counterpartyName,
  };
}

export async function openReferralCase(
  userId: string,
  referralId: string,
): Promise<ReferralCaseOpenResponse | { error: string }> {
  try {
    return await prisma.$transaction(async (tx) => {
      const grant = await tx.referralCaseGrant.findFirst({
        where: {
          referralId,
          userId,
          openedAt: null,
        },
      });
      if (!grant) throw new Error("no_case");

      const role = grant.role as ReferralCaseRole;
      if (role !== "referrer" && role !== "referee") {
        throw new Error("invalid_grant");
      }

      const reward = rollReferralCase(secureRnd);

      await tx.referralCaseGrant.update({
        where: { id: grant.id },
        data: { openedAt: new Date() },
      });

      const profile = await applyLootReward(
        tx,
        userId,
        LOOT_REFERRAL_MILESTONE_SOURCE,
        0,
        reward,
      );

      const welcomeRow = await tx.profile.findUniqueOrThrow({
        where: { userId },
        select: { welcomeCaseOpenedAt: true },
      });

      return {
        referralId,
        caseId: LOOT_CASE_REFERRAL_ID,
        role,
        reward,
        coinsSpent: 0 as const,
        welcomeCaseAvailable: isWelcomeCaseAvailableToday(
          welcomeRow.welcomeCaseOpenedAt,
        ),
        profile,
      } satisfies ReferralCaseOpenResponse;
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg === "no_case" || msg === "invalid_grant") return { error: msg };
    return { error: "open_failed" };
  }
}

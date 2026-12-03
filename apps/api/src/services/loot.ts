import { randomBytes } from "node:crypto";
import {
  LOOT_CASE_STANDARD_COST_DIAMONDS,
  LOOT_CASE_STANDARD_ID,
  LOOT_CASE_WELCOME_ID,
  LOOT_WHEEL_COST_DIAMONDS,
  LOOT_WHEEL_SEGMENTS,
  type LootReward,
  isWelcomeCaseAvailableToday,
  rollCase,
  rollWheel,
} from "@tapforge/shared";
import type {
  LootOpenCaseResponse,
  LootSpinResponse,
  LootStatusResponse,
} from "@tapforge/shared";
import { prisma } from "../lib/prisma.js";
import { toGameProfile } from "./profile-map.js";

function secureRnd(): number {
  const buf = randomBytes(6);
  return buf.readUIntBE(0, 6) / 2 ** 48;
}

function rewardToPayload(reward: LootReward): {
  coinsDelta: bigint;
  voucherId: string | null;
} {
  if (reward.kind === "coins" && reward.coins) {
    return { coinsDelta: BigInt(reward.coins), voucherId: null };
  }
  if (reward.kind === "voucher" && reward.voucherId) {
    return { coinsDelta: 0n, voucherId: reward.voucherId };
  }
  return { coinsDelta: 0n, voucherId: null };
}

export async function getLootStatus(userId: string): Promise<LootStatusResponse> {
  const profile = await prisma.profile.findUniqueOrThrow({
    where: { userId },
    select: { welcomeCaseOpenedAt: true },
  });
  return {
    welcomeCaseAvailable: isWelcomeCaseAvailableToday(profile.welcomeCaseOpenedAt),
    wheelCostDiamonds: LOOT_WHEEL_COST_DIAMONDS,
    standardCaseCostDiamonds: LOOT_CASE_STANDARD_COST_DIAMONDS,
    wheelSegmentIds: LOOT_WHEEL_SEGMENTS.map((s) => s.id),
  };
}

async function applyReward(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  userId: string,
  source: string,
  diamondsSpent: number,
  reward: LootReward,
): Promise<ReturnType<typeof toGameProfile>> {
  const { coinsDelta, voucherId } = rewardToPayload(reward);

  const profile = await tx.profile.findUniqueOrThrow({ where: { userId } });
  const updated = await tx.profile.update({
    where: { userId },
    data: {
      coins: profile.coins + coinsDelta,
    },
  });

  await tx.lootWin.create({
    data: {
      userId,
      source,
      rewardKind: reward.kind,
      rewardTitle: reward.title,
      voucherId,
      coinsAwarded: coinsDelta > 0n ? coinsDelta : null,
      diamondsSpent,
    },
  });

  return toGameProfile(updated);
}

export async function spinWheel(
  userId: string,
): Promise<LootSpinResponse | { error: string }> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${userId} FOR UPDATE`;

    const profile = await tx.profile.findUniqueOrThrow({ where: { userId } });
    if (profile.diamonds < BigInt(LOOT_WHEEL_COST_DIAMONDS)) {
      return { error: "insufficient_diamonds" };
    }

    const segment = rollWheel(secureRnd);
    const reward: LootReward = {
      kind: segment.kind,
      title: segment.title,
      emoji: segment.emoji,
      coins: segment.coins,
      voucherId: segment.voucherId,
    };

    await tx.profile.update({
      where: { userId },
      data: {
        diamonds: profile.diamonds - BigInt(LOOT_WHEEL_COST_DIAMONDS),
      },
    });

    const gameProfile = await applyReward(tx, userId, "wheel", LOOT_WHEEL_COST_DIAMONDS, reward);

    const welcomeRow = await tx.profile.findUniqueOrThrow({
      where: { userId },
      select: { welcomeCaseOpenedAt: true },
    });
    const welcomeCaseAvailable = isWelcomeCaseAvailableToday(
      welcomeRow.welcomeCaseOpenedAt,
    );

    return {
      segmentId: segment.id,
      reward,
      diamondsSpent: LOOT_WHEEL_COST_DIAMONDS,
      welcomeCaseAvailable,
      profile: gameProfile,
    };
  });
}

export async function openCase(
  userId: string,
  caseId: string,
): Promise<LootOpenCaseResponse | { error: string }> {
  if (caseId !== LOOT_CASE_WELCOME_ID && caseId !== LOOT_CASE_STANDARD_ID) {
    return { error: "invalid_case" };
  }

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${userId} FOR UPDATE`;

    const profile = await tx.profile.findUniqueOrThrow({ where: { userId } });
    let diamondsSpent = 0;

    if (caseId === LOOT_CASE_WELCOME_ID) {
      if (!isWelcomeCaseAvailableToday(profile.welcomeCaseOpenedAt)) {
        return { error: "welcome_already_claimed" };
      }
    } else if (LOOT_CASE_STANDARD_COST_DIAMONDS > 0) {
      diamondsSpent = LOOT_CASE_STANDARD_COST_DIAMONDS;
      if (profile.diamonds < BigInt(diamondsSpent)) {
        return { error: "insufficient_diamonds" };
      }
      await tx.profile.update({
        where: { userId },
        data: { diamonds: profile.diamonds - BigInt(diamondsSpent) },
      });
    }

    const reward = rollCase(
      caseId as typeof LOOT_CASE_WELCOME_ID | typeof LOOT_CASE_STANDARD_ID,
      secureRnd,
    );

    if (caseId === LOOT_CASE_WELCOME_ID) {
      await tx.profile.update({
        where: { userId },
        data: { welcomeCaseOpenedAt: new Date() },
      });
    }

    const gameProfile = await applyReward(
      tx,
      userId,
      caseId === LOOT_CASE_WELCOME_ID ? "case_welcome" : "case_standard",
      diamondsSpent,
      reward,
    );

    const welcomeRow = await tx.profile.findUniqueOrThrow({
      where: { userId },
      select: { welcomeCaseOpenedAt: true },
    });
    const welcomeCaseAvailable = isWelcomeCaseAvailableToday(
      welcomeRow.welcomeCaseOpenedAt,
    );

    return {
      caseId,
      reward,
      diamondsSpent,
      welcomeCaseAvailable,
      profile: gameProfile,
    };
  });
}
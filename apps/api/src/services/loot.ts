import { randomBytes } from "node:crypto";
import {
  LOOT_CASE_STANDARD_COST_COINS,
  LOOT_CASE_STANDARD_ID,
  LOOT_CASE_WELCOME_ID,
  LOOT_WHEEL_COST_COINS,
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
  LootWinsResponse,
} from "@tapforge/shared";
import { prisma } from "../lib/prisma.js";
import { toGameProfileForUser } from "./boost.js";
import type { GameProfile } from "@tapforge/shared";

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

export async function listLootWins(userId: string): Promise<LootWinsResponse> {
  const rows = await prisma.lootWin.findMany({
    where: {
      userId,
      rewardKind: "voucher",
      voucherFulfilledAt: null,
    },
    orderBy: { createdAt: "desc" },
    take: 80,
    select: {
      id: true,
      source: true,
      rewardKind: true,
      rewardTitle: true,
      voucherId: true,
      coinsAwarded: true,
      createdAt: true,
    },
  });

  return {
    wins: rows.map((r) => ({
      id: r.id,
      source: r.source,
      rewardKind: r.rewardKind as "coins" | "voucher",
      rewardTitle: r.rewardTitle,
      voucherId: r.voucherId as LootWinsResponse["wins"][0]["voucherId"],
      coinsAwarded: r.coinsAwarded != null ? r.coinsAwarded.toString() : null,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export async function getLootStatus(userId: string): Promise<LootStatusResponse> {
  const profile = await prisma.profile.findUniqueOrThrow({
    where: { userId },
    select: { welcomeCaseOpenedAt: true },
  });
  return {
    welcomeCaseAvailable: isWelcomeCaseAvailableToday(profile.welcomeCaseOpenedAt),
    wheelCostCoins: LOOT_WHEEL_COST_COINS,
    standardCaseCostCoins: LOOT_CASE_STANDARD_COST_COINS,
    wheelSegmentIds: LOOT_WHEEL_SEGMENTS.map((s) => s.id),
  };
}

export async function applyLootReward(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  userId: string,
  source: string,
  entryFeeCoins: number,
  reward: LootReward,
): Promise<GameProfile> {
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
      diamondsSpent: entryFeeCoins,
    },
  });

  return toGameProfileForUser(userId, updated, tx);
}

export async function spinWheel(
  userId: string,
): Promise<LootSpinResponse | { error: string }> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${userId} FOR UPDATE`;

    const profile = await tx.profile.findUniqueOrThrow({ where: { userId } });
    const fee = BigInt(LOOT_WHEEL_COST_COINS);
    if (profile.coins < fee) {
      return { error: "insufficient_coins" };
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
        coins: profile.coins - fee,
      },
    });

    const gameProfile = await applyLootReward(
      tx,
      userId,
      "wheel",
      LOOT_WHEEL_COST_COINS,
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
      segmentId: segment.id,
      reward,
      coinsSpent: LOOT_WHEEL_COST_COINS,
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
    let coinsSpent = 0;

    if (caseId === LOOT_CASE_WELCOME_ID) {
      if (!isWelcomeCaseAvailableToday(profile.welcomeCaseOpenedAt)) {
        return { error: "welcome_already_claimed" };
      }
    } else if (LOOT_CASE_STANDARD_COST_COINS > 0) {
      coinsSpent = LOOT_CASE_STANDARD_COST_COINS;
      if (profile.coins < BigInt(coinsSpent)) {
        return { error: "insufficient_coins" };
      }
      await tx.profile.update({
        where: { userId },
        data: { coins: profile.coins - BigInt(coinsSpent) },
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

    const gameProfile = await applyLootReward(
      tx,
      userId,
      caseId === LOOT_CASE_WELCOME_ID ? "case_welcome" : "case_standard",
      coinsSpent,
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
      coinsSpent,
      welcomeCaseAvailable,
      profile: gameProfile,
    };
  });
}
import { randomBytes } from "node:crypto";
import {
  CHEST_CLICKS_TARGET,
  LOOT_CASE_STANDARD_ID,
  type ChestClaimResponse,
  gameDateFromKey,
  rollCase,
  weekBoundsForNow,
} from "@tapforge/shared";
import type { Prisma } from "@prisma/client";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { applyLootReward } from "./loot.js";

export type ChestStatus = {
  weekStart: string;
  progress: number;
  target: number;
  claimed: boolean;
  canClaim: boolean;
};

function secureRnd(): number {
  const buf = randomBytes(6);
  return buf.readUIntBE(0, 6) / 2 ** 48;
}

export async function getChestStatus(userId: string): Promise<ChestStatus> {
  const { weekStart } = weekBoundsForNow(new Date(), env.GAME_TIMEZONE);

  const row = await prisma.chestState.findUnique({ where: { userId } });
  const sameWeek =
    row && row.weekStart.toISOString().slice(0, 10) === weekStart;
  const progress = sameWeek ? row.clicksProgress : 0;
  const claimed = Boolean(sameWeek && row?.claimedAt);
  const canClaim = progress >= CHEST_CLICKS_TARGET && !claimed;

  return {
    weekStart,
    progress,
    target: CHEST_CLICKS_TARGET,
    claimed,
    canClaim,
  };
}

export async function bumpChestProgress(
  tx: Prisma.TransactionClient,
  userId: string,
  clicks: number,
): Promise<void> {
  if (clicks <= 0) return;

  const { weekStart } = weekBoundsForNow(new Date(), env.GAME_TIMEZONE);
  const weekDate = gameDateFromKey(weekStart);

  const row = await tx.chestState.findUnique({ where: { userId } });
  const rowWeek = row?.weekStart.toISOString().slice(0, 10);

  if (!row || rowWeek !== weekStart) {
    await tx.chestState.upsert({
      where: { userId },
      create: {
        userId,
        weekStart: weekDate,
        clicksProgress: clicks,
      },
      update: {
        weekStart: weekDate,
        clicksProgress: clicks,
        claimedAt: null,
      },
    });
    return;
  }

  if (row.claimedAt) return;

  await tx.chestState.update({
    where: { userId },
    data: { clicksProgress: { increment: clicks } },
  });
}

export async function claimChest(
  userId: string,
): Promise<ChestClaimResponse | { error: string }> {
  const status = await getChestStatus(userId);
  if (status.claimed) return { error: "already_claimed" };
  if (!status.canClaim) return { error: "chest_not_ready" };

  try {
    const { profile, reward } = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT user_id FROM chest_state WHERE user_id = ${userId} FOR UPDATE`;

      const row = await tx.chestState.findUnique({ where: { userId } });
      if (
        !row ||
        row.weekStart.toISOString().slice(0, 10) !== status.weekStart
      ) {
        throw new Error("chest_state_mismatch");
      }
      if (row.claimedAt) throw new Error("already_claimed");
      if (row.clicksProgress < CHEST_CLICKS_TARGET) {
        throw new Error("chest_not_ready");
      }

      const reward = rollCase(LOOT_CASE_STANDARD_ID, secureRnd);

      await tx.chestState.update({
        where: { userId },
        data: { claimedAt: new Date() },
      });

      const profile = await applyLootReward(
        tx,
        userId,
        "chest_weekly",
        0,
        reward,
      );

      await tx.userCosmetic.upsert({
        where: {
          userId_cosmeticId: { userId, cosmeticId: "frame_weekly_vault" },
        },
        create: { userId, cosmeticId: "frame_weekly_vault" },
        update: {},
      });

      return { profile, reward };
    });

    return {
      ...status,
      progress: status.progress,
      claimed: true,
      canClaim: false,
      reward,
      profile,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (
      msg === "already_claimed" ||
      msg === "chest_not_ready" ||
      msg === "chest_state_mismatch"
    ) {
      return { error: msg };
    }
    throw e;
  }
}
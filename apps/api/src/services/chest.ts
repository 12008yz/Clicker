import {
  CHEST_CLICKS_TARGET,
  gameDateFromKey,
  weekBoundsForNow,
} from "@tapforge/shared";
import type { Prisma } from "@prisma/client";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";

export type ChestStatus = {
  weekStart: string;
  progress: number;
  target: number;
  claimed: boolean;
  canClaim: boolean;
};

export async function getChestStatus(userId: string): Promise<ChestStatus> {
  const { weekStart } = weekBoundsForNow(new Date(), env.GAME_TIMEZONE);
  const weekDate = gameDateFromKey(weekStart);

  const row = await prisma.chestState.findUnique({ where: { userId } });
  const sameWeek =
    row &&
    row.weekStart.toISOString().slice(0, 10) === weekStart;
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
): Promise<ChestStatus | { error: string }> {
  const status = await getChestStatus(userId);
  if (status.claimed) return { error: "already_claimed" };
  if (!status.canClaim) return { error: "chest_not_ready" };

  try {
    await prisma.$transaction(async (tx) => {
      const row = await tx.chestState.findUnique({ where: { userId } });
      if (!row || row.weekStart.toISOString().slice(0, 10) !== status.weekStart) {
        throw new Error("chest_state_mismatch");
      }
      if (row.claimedAt) throw new Error("already_claimed");
      if (row.clicksProgress < CHEST_CLICKS_TARGET) {
        throw new Error("chest_not_ready");
      }

      await tx.chestState.update({
        where: { userId },
        data: { claimedAt: new Date() },
      });

      await tx.userCosmetic.upsert({
        where: {
          userId_cosmeticId: { userId, cosmeticId: "frame_bronze" },
        },
        create: { userId, cosmeticId: "frame_bronze" },
        update: {},
      });
    });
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

  return getChestStatus(userId);
}
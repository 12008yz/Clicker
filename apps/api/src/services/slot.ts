import { randomBytes } from "node:crypto";
import {
  isWelcomeCaseAvailableToday,
  SLOT_SPIN_COST_COINS,
  spinSlot,
  type SlotSpinResponse,
} from "@tapforge/shared";
import { prisma } from "../lib/prisma.js";
import { toGameProfileForUser } from "./boost.js";

function secureRnd(): number {
  const buf = randomBytes(6);
  return buf.readUIntBE(0, 6) / 2 ** 48;
}

export async function spinSlotMachine(
  userId: string,
): Promise<SlotSpinResponse | { error: string }> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${userId} FOR UPDATE`;

    const profile = await tx.profile.findUniqueOrThrow({ where: { userId } });
    const fee = BigInt(SLOT_SPIN_COST_COINS);
    if (profile.coins < fee) {
      return { error: "insufficient_coins" };
    }

    const outcome = spinSlot(secureRnd);
    const netCoins = BigInt(outcome.coinsWon) - fee;

    const updated = await tx.profile.update({
      where: { userId },
      data: {
        coins: profile.coins + netCoins,
      },
    });

    await tx.lootWin.create({
      data: {
        userId,
        source: "slot_spin",
        rewardKind: "coins",
        rewardTitle:
          outcome.coinsWon > 0
            ? `Слот: +${outcome.coinsWon}`
            : "Слот: без выигрыша",
        voucherId: null,
        coinsAwarded: outcome.coinsWon > 0 ? BigInt(outcome.coinsWon) : null,
        diamondsSpent: SLOT_SPIN_COST_COINS,
      },
    });

    return {
      grid: outcome.grid,
      lineWins: outcome.evaluation.lineWins,
      scatterCount: outcome.evaluation.scatterCount,
      bonusTriggered: outcome.evaluation.bonusTriggered,
      betCoins: outcome.betCoins,
      coinsWon: outcome.coinsWon,
      lineAndScatterCoins: outcome.lineAndScatterCoins,
      bonusPickCoins: outcome.bonusPickCoins,
      coinsSpent: SLOT_SPIN_COST_COINS,
      welcomeCaseAvailable: isWelcomeCaseAvailableToday(
        profile.welcomeCaseOpenedAt,
      ),
      profile: await toGameProfileForUser(userId, updated, tx),
    };
  });
}
import {
  SKU_AUTOCLICK_2H,
  SKU_MULT_X2_1H,
  SKU_OFFLINE_ENERGY_8H,
  SKU_OFFLINE_FULL_8H,
  coinsAttributedToMultBoost,
} from "@tapforge/shared";
import type { Prisma } from "@prisma/client";

type Db = Prisma.TransactionClient;

export async function addBoostCoinsEarned(
  db: Db,
  userId: string,
  sku: string,
  coins: bigint,
): Promise<void> {
  if (coins <= 0n) return;
  const now = new Date();
  const row = await db.userBoost.findFirst({
    where: { userId, sku, expiresAt: { gt: now } },
    orderBy: { expiresAt: "desc" },
  });
  if (!row) return;
  await db.userBoost.update({
    where: { id: row.id },
    data: { coinsEarned: { increment: coins } },
  });
}

export async function attributeMultBoostEarned(
  db: Db,
  userId: string,
  earned: bigint,
  boostMult: number,
): Promise<void> {
  const bonus = coinsAttributedToMultBoost(earned, boostMult);
  await addBoostCoinsEarned(db, userId, SKU_MULT_X2_1H, bonus);
}

export async function attributeSyncBoostEarnings(
  db: Db,
  userId: string,
  opts: {
    boostMult: number;
    autoclickEarned: bigint;
    offlineEarned: bigint;
    offlineEnergyFarm: boolean;
  },
): Promise<void> {
  const { boostMult, autoclickEarned, offlineEarned } = opts;
  if (autoclickEarned > 0n) {
    await addBoostCoinsEarned(db, userId, SKU_AUTOCLICK_2H, autoclickEarned);
    await attributeMultBoostEarned(db, userId, autoclickEarned, boostMult);
  } else if (offlineEarned > 0n) {
    if (opts.offlineEnergyFarm) {
      await addBoostCoinsEarned(db, userId, SKU_OFFLINE_ENERGY_8H, offlineEarned);
    } else {
      await addBoostCoinsEarned(db, userId, SKU_OFFLINE_FULL_8H, offlineEarned);
    }
    await attributeMultBoostEarned(db, userId, offlineEarned, boostMult);
  }
}
import {
  COINS_PER_DIAMOND,
  EXCHANGE_DIAMONDS_MAX_PER_REQUEST,
  coinsForDiamondCount,
} from "@tapforge/shared";
import { prisma } from "../lib/prisma.js";
import { toGameProfile } from "./profile-map.js";

export async function exchangeCoinsForDiamonds(
  userId: string,
  count: number,
): Promise<
  | {
      diamondsMinted: number;
      coinsSpent: string;
      profile: ReturnType<typeof toGameProfile>;
    }
  | { error: string }
> {
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > EXCHANGE_DIAMONDS_MAX_PER_REQUEST
  ) {
    return { error: "invalid_amount" };
  }

  const coinsSpent = coinsForDiamondCount(count);
  if (coinsSpent <= 0n) return { error: "invalid_amount" };

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${userId} FOR UPDATE`;

    const profile = await tx.profile.findUniqueOrThrow({
      where: { userId },
    });

    if (profile.coins < coinsSpent) {
      return { error: "insufficient_coins" };
    }

    const updated = await tx.profile.update({
      where: { userId },
      data: {
        coins: profile.coins - coinsSpent,
        diamonds: profile.diamonds + BigInt(count),
      },
    });

    return {
      diamondsMinted: count,
      coinsSpent: coinsSpent.toString(),
      profile: toGameProfile(updated),
    };
  });
}

export function getExchangeInfo() {
  return {
    coinsPerDiamond: COINS_PER_DIAMOND,
    maxDiamondsPerRequest: EXCHANGE_DIAMONDS_MAX_PER_REQUEST,
  };
}
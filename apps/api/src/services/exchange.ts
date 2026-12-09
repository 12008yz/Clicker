import {
  COINS_PER_DIAMOND,
  EXCHANGE_DIAMONDS_MAX_PER_REQUEST,
  EXCHANGE_DIAMONDS_WEEKLY_CAP,
  coinsForDiamondCount,
  exchangeDiamondsHeadroom,
  weekBoundsForNow,
} from "@tapforge/shared";
import type { ExchangeLimitsResponse } from "@tapforge/shared";
import { prisma } from "../lib/prisma.js";
import { toGameProfileForUser } from "./boost.js";
import type { GameProfile } from "@tapforge/shared";

const GAME_TZ = process.env.GAME_TIMEZONE ?? "Europe/Moscow";

function parseWeekDate(iso: string): Date {
  return new Date(`${iso}T12:00:00.000Z`);
}

function mintStateForWeek(
  profile: {
    exchangeMintWeekStart: Date | null;
    diamondsMintedThisWeek: number;
  },
  weekStart: string,
) {
  const stored =
    profile.exchangeMintWeekStart?.toISOString().slice(0, 10) ?? null;
  if (stored === weekStart) {
    return profile.diamondsMintedThisWeek;
  }
  return 0;
}

export function getExchangeInfo() {
  return {
    coinsPerDiamond: COINS_PER_DIAMOND,
    maxDiamondsPerRequest: EXCHANGE_DIAMONDS_MAX_PER_REQUEST,
    weeklyMintCap: EXCHANGE_DIAMONDS_WEEKLY_CAP,
  };
}

export async function getExchangeLimits(
  userId: string,
): Promise<ExchangeLimitsResponse> {
  const bounds = weekBoundsForNow(new Date(), GAME_TZ);
  const profile = await prisma.profile.findUniqueOrThrow({
    where: { userId },
    select: {
      exchangeMintWeekStart: true,
      diamondsMintedThisWeek: true,
    },
  });
  const minted = mintStateForWeek(profile, bounds.weekStart);
  const headroom = exchangeDiamondsHeadroom(minted);
  return {
    coinsPerDiamond: COINS_PER_DIAMOND,
    maxDiamondsPerRequest: EXCHANGE_DIAMONDS_MAX_PER_REQUEST,
    weeklyMintCap: EXCHANGE_DIAMONDS_WEEKLY_CAP,
    diamondsMintedThisWeek: minted,
    diamondsMintableThisWeek: headroom,
    weekStart: bounds.weekStart,
    weekEnd: bounds.weekEnd,
  };
}

export async function exchangeCoinsForDiamonds(
  userId: string,
  count: number,
): Promise<
  | {
      diamondsMinted: number;
      coinsSpent: string;
      weeklyMinted: number;
      weeklyCap: number;
      profile: GameProfile;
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

  const bounds = weekBoundsForNow(new Date(), GAME_TZ);
  const weekStartDate = parseWeekDate(bounds.weekStart);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${userId} FOR UPDATE`;

    const profile = await tx.profile.findUniqueOrThrow({
      where: { userId },
    });

    const mintedBefore = mintStateForWeek(profile, bounds.weekStart);
    const headroom = exchangeDiamondsHeadroom(mintedBefore);
    if (count > headroom) {
      return { error: "weekly_cap_exceeded" };
    }

    if (profile.coins < coinsSpent) {
      return { error: "insufficient_coins" };
    }

    const mintedAfter = mintedBefore + count;
    const weekNeedsReset =
      profile.exchangeMintWeekStart?.toISOString().slice(0, 10) !==
      bounds.weekStart;

    const updated = await tx.profile.update({
      where: { userId },
      data: {
        coins: profile.coins - coinsSpent,
        diamonds: profile.diamonds + BigInt(count),
        exchangeMintWeekStart: weekStartDate,
        diamondsMintedThisWeek: weekNeedsReset ? count : mintedAfter,
      },
    });

    return {
      diamondsMinted: count,
      coinsSpent: coinsSpent.toString(),
      weeklyMinted: mintedAfter,
      weeklyCap: EXCHANGE_DIAMONDS_WEEKLY_CAP,
      profile: await toGameProfileForUser(userId, updated, tx),
    };
  });
}
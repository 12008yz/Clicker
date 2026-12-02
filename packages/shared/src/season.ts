export const SEASON_PREMIUM_SKU_PREFIX = "season_premium_";

export function seasonPremiumSku(seasonId: string): string {
  return `${SEASON_PREMIUM_SKU_PREFIX}${seasonId}`;
}

export function parseSeasonPremiumSku(sku: string): string | null {
  if (!sku.startsWith(SEASON_PREMIUM_SKU_PREFIX)) return null;
  const id = sku.slice(SEASON_PREMIUM_SKU_PREFIX.length);
  return id.length > 0 ? id : null;
}

export type SeasonTierReward = {
  coins?: number;
  cosmeticId?: string;
};

export type SeasonTierDef = {
  tier: number;
  xpRequired: number;
  free?: SeasonTierReward;
  premium?: SeasonTierReward;
};

/** Stars за premium track текущего сезона. */
export const SEASON_PREMIUM_STARS = 99;

export const DEFAULT_SEASON_TIERS: SeasonTierDef[] = [
  { tier: 1, xpRequired: 50, free: { coins: 100 }, premium: { coins: 300 } },
  {
    tier: 2,
    xpRequired: 200,
    free: { cosmeticId: "frame_bronze" },
    premium: { cosmeticId: "frame_season_gold" },
  },
  { tier: 3, xpRequired: 600, free: { coins: 500 }, premium: { coins: 1500 } },
  {
    tier: 4,
    xpRequired: 1500,
    free: { cosmeticId: "title_apprentice" },
    premium: { cosmeticId: "title_season_champion" },
  },
  {
    tier: 5,
    xpRequired: 4000,
    free: { coins: 2000 },
    premium: { cosmeticId: "frame_silver" },
  },
];

/** Season XP начисляется за заработанные монеты (отдельно от уровня). */
export function seasonXpFromCoins(coins: bigint): number {
  if (coins <= 0n) return 0;
  const chunk = Number(coins / 50n);
  return Math.max(1, chunk);
}

export type SeasonTrack = "free" | "premium";

export type SeasonTierView = {
  tier: number;
  xpRequired: number;
  freeReward: SeasonTierReward | null;
  premiumReward: SeasonTierReward | null;
  freeClaimed: boolean;
  premiumClaimed: boolean;
  freeClaimable: boolean;
  premiumClaimable: boolean;
};

export type SeasonCurrentResponse = {
  season: {
    id: string;
    title: string;
    startsAt: string;
    endsAt: string;
    premiumSku: string;
    premiumStars: number;
  } | null;
  progress: {
    seasonXp: number;
    premiumUnlocked: boolean;
  } | null;
  tiers: SeasonTierView[];
};

export type SeasonClaimTierResponse = {
  track: SeasonTrack;
  tier: number;
  profile: { coins: string };
  progress: { seasonXp: number; premiumUnlocked: boolean };
  tiers: SeasonTierView[];
};
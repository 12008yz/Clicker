import {
  pickWeighted,
  LOOT_CASE_ROULETTE_LENGTH,
  LOOT_CASE_ROULETTE_WIN_INDEX_MAX,
  LOOT_CASE_ROULETTE_WIN_INDEX_MIN,
  LOOT_LEADERBOARD_PRIZE_ROULETTE_STUBS,
  type LootCaseTier,
  type LootReward,
} from "./loot.js";

export const LOOT_CASE_REFERRAL_ID = "referral_milestone";

export const LOOT_REFERRAL_MILESTONE_SOURCE = "referral_milestone";

/** Доля монет с тапов приглашённого, которая уходит пригласившему (0.2%). */
export const REFERRAL_TAP_COMMISSION_RATE = 0.002;

export const REFERRAL_TAP_COMMISSION_NUMERATOR = 20n;
export const REFERRAL_TAP_COMMISSION_DENOMINATOR = 10000n;

export type ReferralCaseRole = "referrer" | "referee";

export type ReferralPendingCase = {
  referralId: string;
  caseId: typeof LOOT_CASE_REFERRAL_ID;
  role: ReferralCaseRole;
  /** Имя друга (для пригласившего) или пригласившего (для друга). */
  counterpartyName: string;
};

export type ReferralCaseOpenResponse = {
  referralId: string;
  caseId: string;
  role: ReferralCaseRole;
  reward: LootReward;
  coinsSpent: 0;
  welcomeCaseAvailable: boolean;
  profile: {
    coins: string;
    diamonds: string;
    level: number;
    xp: string;
    energy: number;
    energyMax: number;
    lastActiveAt: string | null;
    lastSyncAt: string | null;
  };
};

/** Кейс за серию друга — только ваучеры (без золота). */
export const LOOT_REFERRAL_CASE_TIERS: LootCaseTier[] = [
  {
    id: "ref_stars",
    weight: 38,
    reward: {
      kind: "voucher",
      title: "Telegram Stars",
      emoji: "⭐",
      voucherId: "stars_voucher",
    },
  },
  {
    id: "ref_gift",
    weight: 24,
    reward: {
      kind: "voucher",
      title: "Подарок Telegram",
      emoji: "🎁",
      voucherId: "gift_voucher",
    },
  },
  {
    id: "ref_gram",
    weight: 16,
    reward: {
      kind: "voucher",
      title: "GRAM",
      emoji: "💎",
      voucherId: "gram_voucher",
    },
  },
  {
    id: "ref_premium",
    weight: 12,
    reward: {
      kind: "voucher",
      title: "Premium 1 мес",
      emoji: "👑",
      voucherId: "premium_voucher",
    },
  },
  {
    id: "ref_nft",
    weight: 6,
    reward: {
      kind: "voucher",
      title: "NFT",
      emoji: "🎭",
      voucherId: "nft_voucher",
    },
  },
];

export function settleReferralTapCommission(
  earned: bigint,
  acc: bigint,
): { payout: bigint; acc: bigint } {
  if (earned <= 0n) return { payout: 0n, acc };
  const next = acc + earned * REFERRAL_TAP_COMMISSION_NUMERATOR;
  const payout = next / REFERRAL_TAP_COMMISSION_DENOMINATOR;
  return { payout, acc: next % REFERRAL_TAP_COMMISSION_DENOMINATOR };
}

export function rollReferralCase(rnd: () => number = Math.random): LootReward {
  return pickWeighted(LOOT_REFERRAL_CASE_TIERS, rnd).reward;
}

export function buildReferralCaseRouletteSequence(
  winning: LootReward,
  rnd: () => number = Math.random,
): { items: LootReward[]; winIndex: number } {
  const filler = [
    ...LOOT_REFERRAL_CASE_TIERS.map((t) => t.reward),
    ...LOOT_LEADERBOARD_PRIZE_ROULETTE_STUBS,
  ];
  const span =
    LOOT_CASE_ROULETTE_WIN_INDEX_MAX - LOOT_CASE_ROULETTE_WIN_INDEX_MIN + 1;
  const winIndex =
    LOOT_CASE_ROULETTE_WIN_INDEX_MIN + Math.floor(rnd() * span);
  const items: LootReward[] = [];
  for (let i = 0; i < LOOT_CASE_ROULETTE_LENGTH; i++) {
    if (i === winIndex) {
      items.push(winning);
    } else {
      items.push(filler[Math.floor(rnd() * filler.length)]!);
    }
  }
  return { items, winIndex };
}
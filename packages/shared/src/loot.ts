import { gameDateKey } from "./game-day.js";

export const LOOT_WHEEL_COST_COINS = 300;
export const LOOT_CASE_STANDARD_COST_COINS = 790;

/** @deprecated используй LOOT_WHEEL_COST_COINS */
export const LOOT_WHEEL_COST_DIAMONDS = LOOT_WHEEL_COST_COINS;
/** @deprecated используй LOOT_CASE_STANDARD_COST_COINS */
export const LOOT_CASE_STANDARD_COST_DIAMONDS = LOOT_CASE_STANDARD_COST_COINS;
export const LOOT_CASE_STANDARD_ID = "standard";
export const LOOT_CASE_WELCOME_ID = "welcome";

/** Монеты в клубном кейсе — только эти два номинала. */
export const LOOT_CASE_COINS_LOW = "1900";
export const LOOT_CASE_COINS_HIGH = "5500";

/** Ежедневный (стартовый) кейс — 150 / 300. */
export const LOOT_WELCOME_CASE_COINS_LOW = "150";
export const LOOT_WELCOME_CASE_COINS_HIGH = "300";

export type LootRewardKind = "coins" | "voucher";

export type LootVoucherId = "stars_voucher" | "gift_voucher" | "gram_voucher";

export type LootReward = {
  kind: LootRewardKind;
  title: string;
  emoji: string;
  coins?: string;
  /** Будущая ручная выдача (Stars / подарок / GRAM). */
  voucherId?: LootVoucherId;
};

const LOOT_REDEEMABLE_VOUCHERS: LootVoucherId[] = [
  "stars_voucher",
  "gift_voucher",
  "gram_voucher",
];

export function isLootVoucherRedeemable(reward: LootReward): boolean {
  return (
    reward.kind === "voucher" &&
    reward.voucherId != null &&
    LOOT_REDEEMABLE_VOUCHERS.includes(reward.voucherId)
  );
}

export function lootVoucherWithdrawLabel(voucherId: LootVoucherId): string {
  switch (voucherId) {
    case "stars_voucher":
      return "Вывести Stars";
    case "gift_voucher":
      return "Вывести подарок";
    case "gram_voucher":
      return "Вывести GRAM";
    default:
      return "Вывести";
  }
}

export type LootWheelSegment = LootReward & {
  id: string;
  weight: number;
};

/** Сегменты колеса (веса — только на сервере). */
export const LOOT_WHEEL_SEGMENTS: LootWheelSegment[] = [
  {
    id: "w_coins_12",
    weight: 22,
    kind: "coins",
    title: "12 монет",
    emoji: "🪙",
    coins: "12",
  },
  {
    id: "w_coins_22",
    weight: 20,
    kind: "coins",
    title: "22 монеты",
    emoji: "🪙",
    coins: "22",
  },
  {
    id: "w_coins_45",
    weight: 14,
    kind: "coins",
    title: "45 монет",
    emoji: "💰",
    coins: "45",
  },
  {
    id: "w_coins_90",
    weight: 8,
    kind: "coins",
    title: "90 монет",
    emoji: "💰",
    coins: "90",
  },
  {
    id: "w_coins_8",
    weight: 18,
    kind: "coins",
    title: "8 монет",
    emoji: "🪙",
    coins: "8",
  },
  {
    id: "w_lucky_38",
    weight: 14,
    kind: "coins",
    title: "Удача! 38",
    emoji: "✨",
    coins: "38",
  },
  {
    id: "w_stars_ticket",
    weight: 3,
    kind: "voucher",
    title: "Заявка: Stars",
    emoji: "⭐",
    voucherId: "stars_voucher",
  },
  {
    id: "w_gift_ticket",
    weight: 1,
    kind: "voucher",
    title: "Заявка: подарок",
    emoji: "🎁",
    voucherId: "gift_voucher",
  },
];

export type LootCaseTier = {
  id: string;
  weight: number;
  reward: LootReward;
};

/** Ежедневный стартовый кейс (раз в сутки MSK). */
export const LOOT_WELCOME_CASE_TIERS: LootCaseTier[] = [
  {
    id: "welcome_coins_150",
    weight: 70,
    reward: {
      kind: "coins",
      title: "150 золота",
      emoji: "🪙",
      coins: LOOT_WELCOME_CASE_COINS_LOW,
    },
  },
  {
    id: "welcome_coins_300",
    weight: 25,
    reward: {
      kind: "coins",
      title: "300 золота",
      emoji: "💰",
      coins: LOOT_WELCOME_CASE_COINS_HIGH,
    },
  },
  {
    id: "welcome_gift",
    weight: 5,
    reward: {
      kind: "voucher",
      title: "Шанс на подарок",
      emoji: "🎁",
      voucherId: "gift_voucher",
    },
  },
];

/** Платный кейс за бриллианты. */
export const LOOT_STANDARD_CASE_TIERS: LootCaseTier[] = [
  {
    id: "std_coins_1900",
    weight: 40,
    reward: {
      kind: "coins",
      title: "1 900 золота",
      emoji: "🪙",
      coins: LOOT_CASE_COINS_LOW,
    },
  },
  {
    id: "std_coins_5500",
    weight: 35,
    reward: {
      kind: "coins",
      title: "5 500 золота",
      emoji: "💰",
      coins: LOOT_CASE_COINS_HIGH,
    },
  },
  {
    id: "std_stars",
    weight: 6,
    reward: {
      kind: "voucher",
      title: "Заявка: Stars",
      emoji: "⭐",
      voucherId: "stars_voucher",
    },
  },
  {
    id: "std_gift",
    weight: 2,
    reward: {
      kind: "voucher",
      title: "Заявка: подарок",
      emoji: "🎁",
      voucherId: "gift_voucher",
    },
  },
  {
    id: "std_gram",
    weight: 2,
    reward: {
      kind: "voucher",
      title: "Заявка: GRAM",
      emoji: "💎",
      voucherId: "gram_voucher",
    },
  },
];

export function pickWeighted<T extends { weight: number }>(
  items: readonly T[],
  rnd: () => number = Math.random,
): T {
  if (items.length === 0) throw new Error("empty_pool");
  const total = items.reduce((s, i) => s + i.weight, 0);
  if (total <= 0) return items[0]!;
  let r = rnd() * total;
  for (const item of items) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return items[items.length - 1]!;
}

export function rollWheel(rnd: () => number = Math.random): LootWheelSegment {
  return pickWeighted(LOOT_WHEEL_SEGMENTS, rnd);
}

export function rollCase(
  caseId: typeof LOOT_CASE_WELCOME_ID | typeof LOOT_CASE_STANDARD_ID,
  rnd: () => number = Math.random,
): LootReward {
  const pool =
    caseId === LOOT_CASE_WELCOME_ID
      ? LOOT_WELCOME_CASE_TIERS
      : LOOT_STANDARD_CASE_TIERS;
  return pickWeighted(pool, rnd).reward;
}

/** Только для UI горизонтальной рулетки (не таблица дропа). */
export const LOOT_CASE_ROULETTE_STUBS: LootReward[] = [
  { kind: "coins", title: "Буст ×2", emoji: "⚡" },
  { kind: "coins", title: "Энергия +10", emoji: "🔋" },
  { kind: "coins", title: "Скин курсора", emoji: "🖱️" },
  { kind: "voucher", title: "NFT (скоро)", emoji: "🎭" },
  { kind: "coins", title: "Удача +5%", emoji: "🍀" },
  { kind: "coins", title: "Секрет", emoji: "❓" },
];

export const LOOT_CASE_ROULETTE_WIN_INDEX = 36;
export const LOOT_CASE_ROULETTE_WIN_INDEX_MIN = 32;
export const LOOT_CASE_ROULETTE_WIN_INDEX_MAX = 40;
export const LOOT_CASE_ROULETTE_LENGTH = 48;

export function buildCaseRouletteSequence(
  caseId: typeof LOOT_CASE_WELCOME_ID | typeof LOOT_CASE_STANDARD_ID,
  winning: LootReward,
  rnd: () => number = Math.random,
): { items: LootReward[]; winIndex: number } {
  const tierPool =
    caseId === LOOT_CASE_WELCOME_ID
      ? LOOT_WELCOME_CASE_TIERS
      : LOOT_STANDARD_CASE_TIERS;
  const filler = [
    ...tierPool.map((t) => t.reward),
    ...LOOT_CASE_ROULETTE_STUBS,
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

export function wheelSegmentIndex(segmentId: string): number {
  return LOOT_WHEEL_SEGMENTS.findIndex((s) => s.id === segmentId);
}

/** Стартовый сундук — раз в игровые сутки (MSK), см. `welcome_case_opened_at`. */
export function isWelcomeCaseAvailableToday(
  welcomeCaseOpenedAt: Date | null,
  now: Date = new Date(),
): boolean {
  if (welcomeCaseOpenedAt == null) return true;
  return gameDateKey(welcomeCaseOpenedAt) !== gameDateKey(now);
}

export type LootStatusResponse = {
  welcomeCaseAvailable: boolean;
  wheelCostCoins: number;
  standardCaseCostCoins: number;
  wheelSegmentIds: string[];
};

export type LootSpinResponse = {
  segmentId: string;
  reward: LootReward;
  coinsSpent: number;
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

export type LootOpenCaseResponse = {
  caseId: string;
  reward: LootReward;
  coinsSpent: number;
  welcomeCaseAvailable: boolean;
  profile: LootSpinResponse["profile"];
};
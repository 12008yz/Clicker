import { gameDateKey } from "./game-day.js";
import type { LeaderboardPrizeRank } from "./leaderboard-prize.js";

export const LOOT_WHEEL_COST_COINS = 300;
export const LOOT_CASE_STANDARD_COST_COINS = 790;

/** @deprecated используй LOOT_WHEEL_COST_COINS */
export const LOOT_WHEEL_COST_DIAMONDS = LOOT_WHEEL_COST_COINS;
/** @deprecated используй LOOT_CASE_STANDARD_COST_COINS */
export const LOOT_CASE_STANDARD_COST_DIAMONDS = LOOT_CASE_STANDARD_COST_COINS;
export const LOOT_CASE_STANDARD_ID = "standard";
export const LOOT_CASE_WELCOME_ID = "welcome";

/** Платный кейс: диапазон монетных дропов (вместе с ваучерами в пуле). */
export const LOOT_CASE_COINS_LOW = "90";
export const LOOT_CASE_COINS_HIGH = "5600";

/** Стартовый кейс: урезанный верх для бесплатного дропа. */
export const LOOT_WELCOME_CASE_COINS_LOW = "90";
export const LOOT_WELCOME_CASE_COINS_HIGH = "720";

export type LootRewardKind = "coins" | "voucher";

export type LootVoucherId =
  | "stars_voucher"
  | "gift_voucher"
  | "gram_voucher"
  | "premium_voucher"
  | "nft_voucher";

/** Все ваучеры, которые могут выпасть в клубном кейсе. */
export const LOOT_CASE_VOUCHER_IDS: LootVoucherId[] = [
  "stars_voucher",
  "gift_voucher",
  "gram_voucher",
  "premium_voucher",
];

/** Ваучеры на колесе (без подарка — только Stars, GRAM, Premium). */
export const LOOT_WHEEL_VOUCHER_IDS: LootVoucherId[] = [
  "stars_voucher",
  "gram_voucher",
  "premium_voucher",
];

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
  "premium_voucher",
  "nft_voucher",
];

export function isLootVoucherRedeemable(reward: LootReward): boolean {
  return (
    reward.kind === "voucher" &&
    reward.voucherId != null &&
    LOOT_REDEEMABLE_VOUCHERS.includes(reward.voucherId)
  );
}

/** Вывод только не-монетных призов: подарки, Stars, GRAM, NFT и т.п. */
export function isLootRewardWithdrawable(reward: LootReward): boolean {
  return reward.kind === "voucher";
}

export function lootVoucherEmoji(voucherId: LootVoucherId): string {
  switch (voucherId) {
    case "stars_voucher":
      return "⭐";
    case "gift_voucher":
      return "🎁";
    case "gram_voucher":
      return "💎";
    case "premium_voucher":
      return "👑";
    case "nft_voucher":
      return "🎭";
    default:
      return "🎁";
  }
}

export function lootVoucherWithdrawLabel(voucherId: LootVoucherId): string {
  switch (voucherId) {
    case "stars_voucher":
      return "Вывести Stars";
    case "gift_voucher":
      return "Вывести подарок";
    case "gram_voucher":
      return "Вывести GRAM";
    case "premium_voucher":
      return "Оформить Premium";
    case "nft_voucher":
      return "Вывести NFT";
    default:
      return "Вывести";
  }
}

const LOOT_WITHDRAW_HINT =
  "Приз сохранён. Оформите вывод — пришлём реальную выплату в Telegram (максимум 12 часов).";

const LOOT_WITHDRAW_DONE_MESSAGE =
  "Заявка принята. Ожидайте в течение 12 часов.";

export type LootWithdrawUi = {
  /** Показать кнопку оформления вывода / статуса приза. */
  showWithdraw: boolean;
  label: string;
  hint: string;
  /** Сообщение после оформления вывода. */
  stubMessage: string;
};

/** UI вывода приза из колеса / кейса. */
export function lootWithdrawUi(reward: LootReward): LootWithdrawUi {
  if (!isLootRewardWithdrawable(reward)) {
    return {
      showWithdraw: false,
      label: "Вывести",
      hint: "",
      stubMessage: "",
    };
  }
  if (reward.voucherId) {
    const label = lootVoucherWithdrawLabel(reward.voucherId);
    return {
      showWithdraw: true,
      label,
      hint: LOOT_WITHDRAW_HINT,
      stubMessage: LOOT_WITHDRAW_DONE_MESSAGE,
    };
  }
  return {
    showWithdraw: true,
    label: "Вывести приз",
    hint: "Редкий дроп (NFT и др.) — оформите вывод, доставим в Telegram (до 12 часов).",
    stubMessage: LOOT_WITHDRAW_DONE_MESSAGE,
  };
}

export type LootWheelSegment = LootReward & {
  id: string;
  weight: number;
};

/**
 * Сегменты колеса. Средний возврат монет ≪ цены спина (см. lootWheelCoinsExpected).
 * Премиум-ваучеры: Stars, GRAM, Premium (1 мес) — редко; подарок только в кейсах.
 */
const WHEEL_COIN_WEIGHT_SCALE = 4;

export const LOOT_WHEEL_SEGMENTS: LootWheelSegment[] = [
  {
    id: "w_coins_15",
    weight: 26 * WHEEL_COIN_WEIGHT_SCALE,
    kind: "coins",
    title: "15 монет",
    emoji: "🪙",
    coins: "15",
  },
  {
    id: "w_coins_30",
    weight: 22 * WHEEL_COIN_WEIGHT_SCALE,
    kind: "coins",
    title: "30 монет",
    emoji: "🪙",
    coins: "30",
  },
  {
    id: "w_coins_55",
    weight: 18 * WHEEL_COIN_WEIGHT_SCALE,
    kind: "coins",
    title: "55 монет",
    emoji: "💰",
    coins: "55",
  },
  {
    id: "w_coins_95",
    weight: 14 * WHEEL_COIN_WEIGHT_SCALE,
    kind: "coins",
    title: "95 монет",
    emoji: "💰",
    coins: "95",
  },
  {
    id: "w_coins_140",
    weight: 9 * WHEEL_COIN_WEIGHT_SCALE,
    kind: "coins",
    title: "140 монет",
    emoji: "✨",
    coins: "140",
  },
  {
    id: "w_coins_220",
    weight: 5 * WHEEL_COIN_WEIGHT_SCALE,
    kind: "coins",
    title: "220 монет",
    emoji: "✨",
    coins: "220",
  },
  {
    id: "w_coins_400",
    weight: 2 * WHEEL_COIN_WEIGHT_SCALE,
    kind: "coins",
    title: "400 монет",
    emoji: "💎",
    coins: "400",
  },
  {
    id: "w_stars_ticket",
    weight: 2,
    kind: "voucher",
    title: "Telegram Stars",
    emoji: "⭐",
    voucherId: "stars_voucher",
  },
  {
    id: "w_gram_ticket",
    weight: 1,
    kind: "voucher",
    title: "GRAM",
    emoji: "💎",
    voucherId: "gram_voucher",
  },
  {
    id: "w_premium_ticket",
    weight: 1,
    kind: "voucher",
    title: "Premium 1 мес",
    emoji: "👑",
    voucherId: "premium_voucher",
  },
];

export type LootCaseTier = {
  id: string;
  weight: number;
  reward: LootReward;
};

const WELCOME_COIN_WEIGHT_SCALE = 3;
const STANDARD_COIN_WEIGHT_SCALE = 4;

/** Ежедневный стартовый кейс (раз в сутки MSK). */
export const LOOT_WELCOME_CASE_TIERS: LootCaseTier[] = [
  {
    id: "welcome_coins_90",
    weight: 32 * WELCOME_COIN_WEIGHT_SCALE,
    reward: {
      kind: "coins",
      title: "90 золота",
      emoji: "🪙",
      coins: "90",
    },
  },
  {
    id: "welcome_coins_160",
    weight: 26 * WELCOME_COIN_WEIGHT_SCALE,
    reward: {
      kind: "coins",
      title: "160 золота",
      emoji: "🪙",
      coins: "160",
    },
  },
  {
    id: "welcome_coins_280",
    weight: 20 * WELCOME_COIN_WEIGHT_SCALE,
    reward: {
      kind: "coins",
      title: "280 золота",
      emoji: "💰",
      coins: "280",
    },
  },
  {
    id: "welcome_coins_450",
    weight: 12 * WELCOME_COIN_WEIGHT_SCALE,
    reward: {
      kind: "coins",
      title: "450 золота",
      emoji: "💰",
      coins: "450",
    },
  },
  {
    id: "welcome_coins_720",
    weight: 6 * WELCOME_COIN_WEIGHT_SCALE,
    reward: {
      kind: "coins",
      title: "720 золота",
      emoji: "💎",
      coins: LOOT_WELCOME_CASE_COINS_HIGH,
    },
  },
  {
    id: "welcome_stars",
    weight: 2,
    reward: {
      kind: "voucher",
      title: "Telegram Stars",
      emoji: "⭐",
      voucherId: "stars_voucher",
    },
  },
  {
    id: "welcome_gift",
    weight: 1,
    reward: {
      kind: "voucher",
      title: "Подарок Telegram",
      emoji: "🎁",
      voucherId: "gift_voucher",
    },
  },
  {
    id: "welcome_gram",
    weight: 1,
    reward: {
      kind: "voucher",
      title: "GRAM",
      emoji: "💎",
      voucherId: "gram_voucher",
    },
  },
  {
    id: "welcome_premium",
    weight: 1,
    reward: {
      kind: "voucher",
      title: "Premium 1 мес",
      emoji: "👑",
      voucherId: "premium_voucher",
    },
  },
];

/** Платный клубный кейс — полный пул (монеты + все ваучеры). RTP монет ~62%. */
export const LOOT_STANDARD_CASE_TIERS: LootCaseTier[] = [
  {
    id: "std_coins_90",
    weight: 28 * STANDARD_COIN_WEIGHT_SCALE,
    reward: {
      kind: "coins",
      title: "90 золота",
      emoji: "🪙",
      coins: LOOT_CASE_COINS_LOW,
    },
  },
  {
    id: "std_coins_180",
    weight: 22 * STANDARD_COIN_WEIGHT_SCALE,
    reward: {
      kind: "coins",
      title: "180 золота",
      emoji: "🪙",
      coins: "180",
    },
  },
  {
    id: "std_coins_350",
    weight: 18 * STANDARD_COIN_WEIGHT_SCALE,
    reward: {
      kind: "coins",
      title: "350 золота",
      emoji: "💰",
      coins: "350",
    },
  },
  {
    id: "std_coins_720",
    weight: 12 * STANDARD_COIN_WEIGHT_SCALE,
    reward: {
      kind: "coins",
      title: "720 золота",
      emoji: "💰",
      coins: "720",
    },
  },
  {
    id: "std_coins_1400",
    weight: 8 * STANDARD_COIN_WEIGHT_SCALE,
    reward: {
      kind: "coins",
      title: "1 400 золота",
      emoji: "✨",
      coins: "1400",
    },
  },
  {
    id: "std_coins_2800",
    weight: 4 * STANDARD_COIN_WEIGHT_SCALE,
    reward: {
      kind: "coins",
      title: "2 800 золота",
      emoji: "✨",
      coins: "2800",
    },
  },
  {
    id: "std_coins_5600",
    weight: 1 * STANDARD_COIN_WEIGHT_SCALE,
    reward: {
      kind: "coins",
      title: "5 600 золота",
      emoji: "💎",
      coins: LOOT_CASE_COINS_HIGH,
    },
  },
  {
    id: "std_stars",
    weight: 3,
    reward: {
      kind: "voucher",
      title: "Telegram Stars",
      emoji: "⭐",
      voucherId: "stars_voucher",
    },
  },
  {
    id: "std_gift",
    weight: 2,
    reward: {
      kind: "voucher",
      title: "Подарок Telegram",
      emoji: "🎁",
      voucherId: "gift_voucher",
    },
  },
  {
    id: "std_gram",
    weight: 1,
    reward: {
      kind: "voucher",
      title: "GRAM",
      emoji: "💎",
      voucherId: "gram_voucher",
    },
  },
  {
    id: "std_premium",
    weight: 1,
    reward: {
      kind: "voucher",
      title: "Premium 1 мес",
      emoji: "👑",
      voucherId: "premium_voucher",
    },
  },
];

/** Кейс призёра недельного топа — только ваучеры (без золота). */
export const LOOT_LEADERBOARD_PRIZE_TIERS: Record<
  LeaderboardPrizeRank,
  LootCaseTier[]
> = {
  1: [
    {
      id: "lb1_stars",
      weight: 36,
      reward: {
        kind: "voucher",
        title: "Telegram Stars",
        emoji: "⭐",
        voucherId: "stars_voucher",
      },
    },
    {
      id: "lb1_gift",
      weight: 24,
      reward: {
        kind: "voucher",
        title: "Подарок Telegram",
        emoji: "🎁",
        voucherId: "gift_voucher",
      },
    },
    {
      id: "lb1_gram",
      weight: 16,
      reward: {
        kind: "voucher",
        title: "GRAM",
        emoji: "💎",
        voucherId: "gram_voucher",
      },
    },
    {
      id: "lb1_premium",
      weight: 14,
      reward: {
        kind: "voucher",
        title: "Premium 1 мес",
        emoji: "👑",
        voucherId: "premium_voucher",
      },
    },
    {
      id: "lb1_nft",
      weight: 10,
      reward: {
        kind: "voucher",
        title: "NFT",
        emoji: "🎭",
        voucherId: "nft_voucher",
      },
    },
  ],
  2: [
    {
      id: "lb2_stars",
      weight: 42,
      reward: {
        kind: "voucher",
        title: "Telegram Stars",
        emoji: "⭐",
        voucherId: "stars_voucher",
      },
    },
    {
      id: "lb2_gift",
      weight: 22,
      reward: {
        kind: "voucher",
        title: "Подарок Telegram",
        emoji: "🎁",
        voucherId: "gift_voucher",
      },
    },
    {
      id: "lb2_gram",
      weight: 14,
      reward: {
        kind: "voucher",
        title: "GRAM",
        emoji: "💎",
        voucherId: "gram_voucher",
      },
    },
    {
      id: "lb2_premium",
      weight: 12,
      reward: {
        kind: "voucher",
        title: "Premium 1 мес",
        emoji: "👑",
        voucherId: "premium_voucher",
      },
    },
    {
      id: "lb2_nft",
      weight: 6,
      reward: {
        kind: "voucher",
        title: "NFT",
        emoji: "🎭",
        voucherId: "nft_voucher",
      },
    },
  ],
  3: [
    {
      id: "lb3_stars",
      weight: 48,
      reward: {
        kind: "voucher",
        title: "Telegram Stars",
        emoji: "⭐",
        voucherId: "stars_voucher",
      },
    },
    {
      id: "lb3_gift",
      weight: 20,
      reward: {
        kind: "voucher",
        title: "Подарок Telegram",
        emoji: "🎁",
        voucherId: "gift_voucher",
      },
    },
    {
      id: "lb3_gram",
      weight: 12,
      reward: {
        kind: "voucher",
        title: "GRAM",
        emoji: "💎",
        voucherId: "gram_voucher",
      },
    },
    {
      id: "lb3_premium",
      weight: 10,
      reward: {
        kind: "voucher",
        title: "Premium 1 мес",
        emoji: "👑",
        voucherId: "premium_voucher",
      },
    },
    {
      id: "lb3_nft",
      weight: 4,
      reward: {
        kind: "voucher",
        title: "NFT",
        emoji: "🎭",
        voucherId: "nft_voucher",
      },
    },
  ],
};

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

export function rollLeaderboardPrize(
  rank: LeaderboardPrizeRank,
  rnd: () => number = Math.random,
): LootReward {
  return pickWeighted(LOOT_LEADERBOARD_PRIZE_TIERS[rank], rnd).reward;
}

/** Матожидание монет с одного открытия (ваучеры = 0 в балансе). */
export function lootCaseCoinsExpected(
  caseId: typeof LOOT_CASE_WELCOME_ID | typeof LOOT_CASE_STANDARD_ID,
): number {
  const pool =
    caseId === LOOT_CASE_WELCOME_ID
      ? LOOT_WELCOME_CASE_TIERS
      : LOOT_STANDARD_CASE_TIERS;
  return lootTierPoolCoinsExpected(pool);
}

export function lootTierPoolCoinsExpected(
  pool: readonly LootCaseTier[],
): number {
  const total = pool.reduce((s, t) => s + t.weight, 0);
  if (total <= 0) return 0;
  let ev = 0;
  for (const tier of pool) {
    const coins =
      tier.reward.kind === "coins" && tier.reward.coins
        ? Number(tier.reward.coins)
        : 0;
    ev += (tier.weight / total) * coins;
  }
  return ev;
}

export function lootWheelCoinsExpected(): number {
  const total = LOOT_WHEEL_SEGMENTS.reduce((s, t) => s + t.weight, 0);
  if (total <= 0) return 0;
  let ev = 0;
  for (const seg of LOOT_WHEEL_SEGMENTS) {
    const coins =
      seg.kind === "coins" && seg.coins ? Number(seg.coins) : 0;
    ev += (seg.weight / total) * coins;
  }
  return ev;
}

/** Только для UI горизонтальной рулетки (не таблица дропа). */
/** Декор горизонтальной рулетки (реальный дроп — только из tierPool). */
export const LOOT_CASE_ROULETTE_STUBS: LootReward[] = [
  { kind: "voucher", title: "Telegram Stars", emoji: "⭐", voucherId: "stars_voucher" },
  { kind: "voucher", title: "Подарок Telegram", emoji: "🎁", voucherId: "gift_voucher" },
  { kind: "voucher", title: "GRAM", emoji: "💎", voucherId: "gram_voucher" },
  { kind: "voucher", title: "Premium 1 мес", emoji: "👑", voucherId: "premium_voucher" },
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

export const LOOT_LEADERBOARD_PRIZE_ROULETTE_STUBS: LootReward[] = [
  ...LOOT_CASE_ROULETTE_STUBS,
  {
    kind: "voucher",
    title: "NFT",
    emoji: "🎭",
    voucherId: "nft_voucher",
  },
];

export function buildLeaderboardPrizeRouletteSequence(
  rank: LeaderboardPrizeRank,
  winning: LootReward,
  rnd: () => number = Math.random,
): { items: LootReward[]; winIndex: number } {
  const tierPool = LOOT_LEADERBOARD_PRIZE_TIERS[rank];
  const filler = [
    ...tierPool.map((t) => t.reward),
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

export type ChestClaimResponse = {
  weekStart: string;
  progress: number;
  target: number;
  claimed: boolean;
  canClaim: boolean;
  reward: LootReward;
  profile: LootSpinResponse["profile"];
};

export type LootWinRecord = {
  id: string;
  source: string;
  rewardKind: LootRewardKind;
  rewardTitle: string;
  voucherId: LootVoucherId | null;
  coinsAwarded: string | null;
  createdAt: string;
};

export type LootWinsResponse = {
  wins: LootWinRecord[];
};

const LOOT_SOURCE_LABELS: Record<string, string> = {
  wheel: "Колесо",
  case_welcome: "Стартовый сундук",
  case_standard: "Клубный кейс",
  chest_weekly: "Сундук недели",
  slot_spin: "Слот",
  signup_milestone: "Кейс за 250 тапов",
  leaderboard_prize_week: "Кейс топ‑3 недели",
  referral_milestone: "Кейс за друга",
};

export function lootWinSourceLabel(source: string): string {
  return LOOT_SOURCE_LABELS[source] ?? "Приз";
}

/** Превью для списка вывода (emoji в БД не хранится). */
export function lootWinToReward(row: LootWinRecord): LootReward {
  if (row.rewardKind === "coins") {
    const coins =
      row.coinsAwarded && BigInt(row.coinsAwarded) > 0n
        ? row.coinsAwarded
        : undefined;
    return {
      kind: "coins",
      title: row.rewardTitle,
      emoji: "🪙",
      coins,
    };
  }
  const voucherId = row.voucherId as LootVoucherId | null;
  return {
    kind: "voucher",
    title: row.rewardTitle,
    emoji:
      voucherId != null ? lootVoucherEmoji(voucherId) : "🎁",
    voucherId: voucherId ?? undefined,
  };
}
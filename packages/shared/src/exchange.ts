/** Монет за 1 бриллиант (меняется в shared перед релизом курса). */
export const COINS_PER_DIAMOND = 50_000;

export const EXCHANGE_DIAMONDS_MAX_PER_REQUEST = 10;

/** Сколько 💎 можно отчеканить за игровую неделю (Пн–Вс MSK) с монет. */
export const EXCHANGE_DIAMONDS_WEEKLY_CAP = 4;

export type PrizeCatalogEntry = {
  id: string;
  title: string;
  diamondsCost: number;
  /** Выдача оператором (подарок / GRAM). */
  manualOnly: boolean;
  /** Будущий redeem: не чаще N раз за неделю на SKU. */
  weeklyLimit?: number;
};

/** Цены шага 2 (redeem) — только бухгалтерия, выдача в API позже. */
export const PRIZE_CATALOG: PrizeCatalogEntry[] = [
  {
    id: "stars_100",
    title: "100 Telegram Stars",
    diamondsCost: 20,
    manualOnly: false,
  },
  {
    id: "tg_gift_small",
    title: "Подарок в Telegram",
    diamondsCost: 35,
    manualOnly: true,
  },
  {
    id: "gram_micro",
    title: "GRAM (микро)",
    diamondsCost: 25,
    manualOnly: true,
    weeklyLimit: 1,
  },
];

export type RewardShowcasePlayMode = "info" | "wheel" | "case";

export type RewardShowcaseSlide = {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  /** Короткий бейдж на слайде */
  tag: string;
  /** Filename under `public/promo/` */
  bannerImage?: string;
  playMode?: RewardShowcasePlayMode;
};

export const REWARD_SHOWCASE_SLIDES: RewardShowcaseSlide[] = [
  {
    id: "wheel",
    title: "Колесо фортуны",
    subtitle: "Крути за бриллианты — монеты или редкая заявка на приз.",
    emoji: "🎡",
    tag: "3 💎 / спин",
    bannerImage: "banner-stars.jpg",
    playMode: "wheel",
  },
  {
    id: "case",
    title: "Сундуки лавки",
    subtitle:
      "Стартовый — один раз дарим. Клубный — бесплатно, рулетка с заглушками.",
    emoji: "🎁",
    tag: "бесплатно",
    bannerImage: "case-premium.png",
    playMode: "case",
  },
  {
    id: "tg_gift",
    title: "Подарок в Telegram",
    subtitle: "Платишь бриллиантами — получаешь подарок в профиль. Как на картинке.",
    emoji: "🎁",
    tag: "в обмене",
    bannerImage: "banner-gifts.jpg",
    playMode: "info",
  },
  {
    id: "stars",
    title: "Telegram Stars",
    subtitle: "Крути барабан и забирай призы за свою активность!.",
    emoji: "⭐",
    tag: "в обмене",
    bannerImage: "banner-stars.jpg",
    playMode: "info",
  },
  {
    id: "gram",
    title: "GRAM",
    subtitle: "Обменивай бриллианты на граммы.",
    emoji: "💎",
    tag: "в обмене",
    bannerImage: "banner-gram.jpg",
    playMode: "info",
  },
  {
    id: "season",
    title: "Сезон",
    subtitle: "Кузница → задания → сезон. Призы за уровни — по таблице сезона.",
    emoji: "🏆",
    tag: "уже играешь",
    bannerImage: "banner-gram.jpg",
    playMode: "info",
  },
];

export type ExchangeCoinsForDiamondsResponse = {
  diamondsMinted: number;
  coinsSpent: string;
  weeklyMinted: number;
  weeklyCap: number;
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

export type ExchangeLimitsResponse = {
  coinsPerDiamond: number;
  maxDiamondsPerRequest: number;
  weeklyMintCap: number;
  diamondsMintedThisWeek: number;
  diamondsMintableThisWeek: number;
  weekStart: string;
  weekEnd: string;
};

export function coinsForDiamondCount(
  count: number,
  coinsPerDiamond = COINS_PER_DIAMOND,
): bigint {
  if (!Number.isInteger(count) || count < 1 || coinsPerDiamond < 1) return 0n;
  return BigInt(count) * BigInt(coinsPerDiamond);
}

export function exchangeDiamondsHeadroom(
  mintedThisWeek: number,
  weeklyCap = EXCHANGE_DIAMONDS_WEEKLY_CAP,
): number {
  if (!Number.isFinite(mintedThisWeek) || mintedThisWeek < 0) mintedThisWeek = 0;
  return Math.max(0, weeklyCap - mintedThisWeek);
}

/** Сколько бриллиантов можно купить за `coins` (лимит за один запрос и неделя). */
export function maxDiamondsForCoins(
  coins: bigint,
  coinsPerDiamond = COINS_PER_DIAMOND,
  weeklyHeadroom?: number,
): number {
  if (coins <= 0n || coinsPerDiamond < 1) return 0;
  const afford = coins / BigInt(coinsPerDiamond);
  if (afford <= 0n) return 0;
  const cap = BigInt(EXCHANGE_DIAMONDS_MAX_PER_REQUEST);
  let n = afford > cap ? cap : afford;
  if (n > BigInt(Number.MAX_SAFE_INTEGER)) {
    n = BigInt(EXCHANGE_DIAMONDS_MAX_PER_REQUEST);
  }
  let max = Number(n);
  if (weeklyHeadroom !== undefined) {
    max = Math.min(max, Math.max(0, weeklyHeadroom));
  }
  return max;
}
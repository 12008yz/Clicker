/** Монет за 1 бриллиант (меняется в shared перед релизом курса). */
export const COINS_PER_DIAMOND = 10_000;

export const EXCHANGE_DIAMONDS_MAX_PER_REQUEST = 100;

export type RewardShowcaseSlide = {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  /** Короткий бейдж на слайде */
  tag: string;
  /** Filename under `public/promo/` */
  bannerImage?: string;
};

export const REWARD_SHOWCASE_SLIDES: RewardShowcaseSlide[] = [
  {
    id: "tg_gift",
    title: "Подарок в Telegram",
    subtitle: "Платишь бриллиантами — получаешь подарок в профиль. Как на картинке.",
    emoji: "🎁",
    tag: "в обмене",
    bannerImage: "banner-gifts.jpg",
  },
  {
    id: "stars",
    title: "Telegram Stars",
    subtitle: "Крути барабан и забирай призы за свою активность!.",
    emoji: "⭐",
    tag: "в обмене",
    bannerImage: "banner-stars.jpg",
  },
  {
    id: "gram",
    title: "GRAM",
    subtitle: "Обменивай бриллианты на граммы.",
    emoji: "💎",
    tag: "в обмене",
    bannerImage: "banner-gram.jpg",
  },
  {
    id: "season",
    title: "Сезон",
    subtitle: "Кузница → задания → сезон. Призы за уровни — по таблице сезона.",
    emoji: "🏆",
    tag: "уже играешь",
    bannerImage: "banner-gram.jpg",
  },
];

export type ExchangeCoinsForDiamondsResponse = {
  diamondsMinted: number;
  coinsSpent: string;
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

export function coinsForDiamondCount(
  count: number,
  coinsPerDiamond = COINS_PER_DIAMOND,
): bigint {
  if (!Number.isInteger(count) || count < 1 || coinsPerDiamond < 1) return 0n;
  return BigInt(count) * BigInt(coinsPerDiamond);
}

/** Сколько бриллиантов можно купить за `coins` (лимит за один запрос). */
export function maxDiamondsForCoins(
  coins: bigint,
  coinsPerDiamond = COINS_PER_DIAMOND,
): number {
  if (coins <= 0n || coinsPerDiamond < 1) return 0;
  const afford = coins / BigInt(coinsPerDiamond);
  if (afford <= 0n) return 0;
  const cap = BigInt(EXCHANGE_DIAMONDS_MAX_PER_REQUEST);
  const n = afford > cap ? cap : afford;
  if (n > BigInt(Number.MAX_SAFE_INTEGER)) return EXCHANGE_DIAMONDS_MAX_PER_REQUEST;
  return Number(n);
}
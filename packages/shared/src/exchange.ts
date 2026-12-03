/** Монет за 1 бриллиант (меняется в shared перед релизом курса). */
export const COINS_PER_DIAMOND = 10_000;

export const EXCHANGE_DIAMONDS_MAX_PER_REQUEST = 100;

export type RewardShowcaseSlide = {
  id: string;
  title: string;
  subtitle: string;
  emoji: string;
  comingSoon: boolean;
  /** Filename under `public/promo/` */
  bannerImage?: string;
};

export const REWARD_SHOWCASE_SLIDES: RewardShowcaseSlide[] = [
  {
    id: "tg_gift",
    title: "Подарок в Telegram",
    subtitle: "Уникальные подарки за активность",
    emoji: "🎁",
    comingSoon: true,
    bannerImage: "banner-gifts.jpg",
  },
  {
    id: "stars",
    title: "Telegram Stars",
    subtitle: "Цифровые награды в экосистеме TG",
    emoji: "⭐",
    comingSoon: true,
    bannerImage: "banner-stars.jpg",
  },
  {
    id: "gram",
    title: "GRAM",
    subtitle: "Вручную лучшим — без гарантии и курса",
    emoji: "💎",
    comingSoon: true,
    bannerImage: "banner-gram.jpg",
  },
  {
    id: "season",
    title: "Сезонные призы",
    subtitle: "Копи опыт сезона во вкладке «Задания»",
    emoji: "🏆",
    comingSoon: false,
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

export function coinsForDiamondCount(count: number): bigint {
  if (!Number.isInteger(count) || count < 1) return 0n;
  return BigInt(count) * BigInt(COINS_PER_DIAMOND);
}
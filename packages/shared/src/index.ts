export type ComboState = {
  streak: number;
  tier: number;
  mult: number;
};

export type ActiveBoost = {
  sku: string;
  expiresAt: string;
  /** Монеты, начисленные за текущую сессию этого буста (с момента покупки/продления). */
  coinsEarned: string;
};

export type GameProfile = {
  coins: string;
  /** Накопленные тысячные доли монеты (0–999), к целым coins при начислении. */
  earnRemainderMilli?: number;
  diamonds: string;
  level: number;
  xp: string;
  energy: number;
  energyMax: number;
  lastActiveAt: string | null;
  lastSyncAt: string | null;
};

export type MeProfile = GameProfile & {
  streakDays: number;
  streakFireTier: number;
};

export type SignupMilestoneStatus = {
  clicks: number;
  target: number;
  completed: boolean;
};

export type MeResponse = {
  signupMilestone?: SignupMilestoneStatus;
  user: {
    id: string;
    telegramId: string;
    username: string | null;
    firstName: string | null;
    /** URL аватара из Telegram (если доступен). */
    photoUrl?: string | null;
    /** Вкладка рассылки в профиле (только для ADMIN_TELEGRAM_IDS). */
    isAdmin?: boolean;
  };
  profile: MeProfile;
  boosts: ActiveBoost[];
  combo: ComboState;
  doubleDayActive: boolean;
  chest: {
    weekStart: string;
    progress: number;
    target: number;
    claimed: boolean;
    canClaim: boolean;
  };
  equippedCosmetics: { id: string; title: string; kind: string }[];
};

export type ClickResponse = {
  profile: GameProfile;
  /** Актуальные бусты (coinsEarned) после клика. */
  boosts?: ActiveBoost[];
  earned: string;
  rejected: number;
  combo: ComboState;
  streakDays: number;
  streakFireTier: number;
  chest: MeResponse["chest"];
  /** Приз за 250 кликов — один раз, в этом ответе click. */
  signupMilestoneReward?: import("./loot.js").LootReward | null;
};

export type SyncResponse = {
  profile: GameProfile;
  boosts?: ActiveBoost[];
  offlineEarned: string;
  autoclickEarned: string;
  showSummary: boolean;
};

export type ShopItem = {
  sku: string;
  title: string;
  description: string;
  starsPrice: number;
  durationSec: number;
  /** Золото при покупке за Stars (пакет пополнения). */
  coinsGrant?: string;
};

export type ShopInvoiceResponse = {
  invoiceUrl: string;
  purchaseId: string;
};

export const APP_NAME = "TapForge";

export * from "./game.js";
export * from "./offline-sync.js";
export * from "./offline-energy-farm.js";
export * from "./boost-earn.js";
export * from "./energy-regen.js";
export * from "./energy-boost.js";
export * from "./combo.js";
export * from "./quests.js";
export * from "./game-day.js";
export * from "./game-week.js";
export * from "./score.js";
export * from "./streak.js";
export * from "./referral.js";
export * from "./referral-reward.js";
export * from "./share.js";
export * from "./season.js";
export * from "./legal.js";
export * from "./exchange.js";
export * from "./loot.js";
export * from "./player.js";
export * from "./gold-packs.js";
export * from "./slot.js";
export * from "./signup-milestone.js";
export * from "./leaderboard-prize.js";
export * from "./presence.js";
export * from "./admin-vouchers.js";
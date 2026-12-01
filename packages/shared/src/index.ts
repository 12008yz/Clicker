export type ComboState = {
  streak: number;
  tier: number;
  mult: number;
};

export type ActiveBoost = {
  sku: string;
  expiresAt: string;
};

export type MeResponse = {
  user: {
    id: string;
    telegramId: string;
    username: string | null;
    firstName: string | null;
  };
  profile: {
    coins: string;
    level: number;
    xp: string;
    energy: number;
    energyMax: number;
    lastActiveAt: string | null;
    lastSyncAt: string | null;
  };
  boosts: ActiveBoost[];
  combo: ComboState;
};

export type GameProfile = MeResponse["profile"];

export type ClickResponse = {
  profile: GameProfile;
  earned: string;
  rejected: number;
  combo: ComboState;
};

export type SyncResponse = {
  profile: GameProfile;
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
};

export type ShopInvoiceResponse = {
  invoiceUrl: string;
  purchaseId: string;
};

export const APP_NAME = "TapForge";

export * from "./game.js";
export * from "./combo.js";
export * from "./quests.js";
export * from "./game-day.js";
export * from "./game-week.js";
export * from "./score.js";
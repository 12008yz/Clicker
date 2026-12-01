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
    lastActiveAt: string | null;
    lastSyncAt: string | null;
  };
};

export const APP_NAME = "TapForge";
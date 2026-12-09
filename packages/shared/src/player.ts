/** Надетая косметика в публичных списках (топ, профиль). */
export type EquippedCosmeticView = {
  id: string;
  title: string;
  kind: string;
};

export type PublicPlayerProfile = {
  userId: string;
  displayName: string;
  photoUrl?: string | null;
  isSelf: boolean;
  level: number;
  streakDays: number;
  streakFireTier: number;
  equippedCosmetics: EquippedCosmeticView[];
  clan: { title: string; code: string } | null;
  weekActivity: {
    weekStart: string;
    weekEnd: string;
    rank: number | null;
    score: number;
  };
};
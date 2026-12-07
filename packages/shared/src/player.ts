export type PublicPlayerProfile = {
  userId: string;
  displayName: string;
  photoUrl?: string | null;
  isSelf: boolean;
  level: number;
  streakDays: number;
  streakFireTier: number;
  equippedCosmetics: { id: string; title: string; kind: string }[];
  clan: { title: string; code: string } | null;
  weekActivity: {
    weekStart: string;
    weekEnd: string;
    rank: number | null;
    score: number;
  };
};
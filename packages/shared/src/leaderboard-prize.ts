import type { LootReward } from "./loot.js";

export const LEADERBOARD_PRIZE_TOP_N = 3;

export type LeaderboardPrizeRank = 1 | 2 | 3;

export const LOOT_LEADERBOARD_PRIZE_SOURCE = "leaderboard_prize_week";

export function leaderboardPrizeCaseId(rank: LeaderboardPrizeRank): string {
  return `leaderboard_prize_${rank}`;
}

export function parseLeaderboardPrizeRank(
  rank: number,
): LeaderboardPrizeRank | null {
  if (rank === 1 || rank === 2 || rank === 3) return rank;
  return null;
}

export type LeaderboardPendingPrize = {
  weekStart: string;
  weekEnd: string;
  rank: LeaderboardPrizeRank;
  caseId: string;
};

export type LeaderboardPrizeOpenResponse = {
  weekStart: string;
  rank: LeaderboardPrizeRank;
  caseId: string;
  reward: LootReward;
  coinsSpent: 0;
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

export const LEADERBOARD_PRIZE_RANK_LABEL: Record<LeaderboardPrizeRank, string> =
  {
    1: "1‑е место",
    2: "2‑е место",
    3: "3‑е место",
  };
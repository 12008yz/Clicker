export const REFERRAL_START_PREFIX = "ref_";
export const CLAN_CHAT_START_PREFIX = "chat_";
export const REFERRAL_REWARD_STREAK_DAYS = 3;
export const REFERRAL_REWARDS_MAX_PER_MONTH = 20;
export const REFERRAL_REWARD_COSMETIC_ID = "frame_referral";

export type ReferralLinkResponse = {
  startParam: string;
  botStartUrl: string | null;
  webAppUrl: string;
  hint: string;
};

export type ClanSummary = {
  id: string;
  title: string;
  code: string;
  memberCount: number;
};

export type ClanMeResponse = {
  clan: ClanSummary | null;
};

export type ClanLeaderboardEntry = {
  rank: number;
  clanId: string;
  title: string;
  score: number;
  topMembers: number;
};

export type ClanLeaderboardResponse = {
  weekStart: string;
  weekEnd: string;
  entries: ClanLeaderboardEntry[];
  myClan: { rank: number | null; score: number } | null;
  disclaimer: string;
};
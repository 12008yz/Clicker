import type { ReferralPendingCase } from "./referral-reward.js";

export const REFERRAL_START_PREFIX = "ref_";
export const CLAN_CHAT_START_PREFIX = "chat_";
export const REFERRAL_REWARD_STREAK_DAYS = 3;
export const REFERRAL_REWARDS_MAX_PER_MONTH = 20;

/** @deprecated кейс вместо рамки; id оставлен для старых записей в БД */
export const REFERRAL_REWARD_COSMETIC_ID = "frame_referral";

export const REFERRAL_REWARD_CASE_LABEL = "Призовой кейс друзьям";

export type ReferralLinkResponse = {
  startParam: string;
  botStartUrl: string | null;
  webAppUrl: string;
  hint: string;
};

export type ReferralInviteStatus = "pending" | "qualified" | "rewarded";

export type ReferralInviteEntry = {
  id: string;
  displayName: string;
  joinedAt: string;
  streakDays: number;
  status: ReferralInviteStatus;
  rewardedAt: string | null;
};

export type ReferralMeResponse = {
  invitedTotal: number;
  rewardsThisMonth: number;
  rewardsMaxPerMonth: number;
  rewardStreakDays: number;
  rewardTitle: string;
  /** Постоянный % с тапов приглашённых (отображение). */
  referralTapCommissionPercent: number;
  /** Незабранный кейс за серию 3 дня (ты или друг). */
  pendingCase: ReferralPendingCase | null;
  invites: ReferralInviteEntry[];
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
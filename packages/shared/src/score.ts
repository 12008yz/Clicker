export type GameConfigWeights = {
  wClicks: number;
  wQuests: number;
  wStreak: number;
  wCombo: number;
  streakCap: number;
};

export type WeeklyScoreInput = {
  validClicks: number;
  questPoints: number;
  /** Текущая `profile.streak_days`, см. CONCEPT activity_score. */
  streakDays: number;
  comboTierSum: number;
  banned: boolean;
  fraudSuspect: boolean;
};

export const DEFAULT_GAME_CONFIG: GameConfigWeights = {
  wClicks: 1,
  wQuests: 8,
  wStreak: 40,
  wCombo: 25,
  streakCap: 7,
};

export type ActivityScoreOptions = {
  /**
   * true (по умолчанию) — призы и admin export: fraud/banned дают 0.
   * false — экран «Топ»: очки по активности; banned по-прежнему 0.
   */
  forPrize?: boolean;
};

/** Вклад в valid_clicks за офлайн: по монетам, не по секундам AFK. */
export function activityClicksFromOfflineCoins(offlineEarned: bigint): number {
  if (offlineEarned <= 0n) return 0;
  const cap = BigInt(Number.MAX_SAFE_INTEGER);
  const n = offlineEarned > cap ? cap : offlineEarned;
  return Number(n);
}

export function computeActivityScore(
  input: WeeklyScoreInput,
  weights: GameConfigWeights = DEFAULT_GAME_CONFIG,
  options?: ActivityScoreOptions,
): number {
  const forPrize = options?.forPrize !== false;
  if (input.banned) return 0;
  if (forPrize && input.fraudSuspect) return 0;

  const streakPart = Math.min(input.streakDays, weights.streakCap);
  const raw =
    weights.wClicks * input.validClicks +
    weights.wQuests * input.questPoints +
    weights.wStreak * streakPart +
    weights.wCombo * input.comboTierSum;

  return Math.floor(raw);
}
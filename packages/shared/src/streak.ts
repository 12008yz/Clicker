export const STREAK_MIN_CLICKS = 25;
export const STREAK_MILESTONES = [3, 7, 14, 30, 60] as const;
export const CHEST_CLICKS_TARGET = 15_000;

/** Визуальный «огонь» на кнопке (0 = нет). */
export function streakFireTier(streakDays: number): number {
  if (streakDays >= 30) return 4;
  if (streakDays >= 14) return 3;
  if (streakDays >= 7) return 2;
  if (streakDays >= 3) return 1;
  return 0;
}
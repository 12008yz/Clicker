import { gameDateFromKey, gameDateKey } from "./game-day.js";

/** Пн=0 … Вс=6. Ключ уже календарный день (`YYYY-MM-DD`), без повторного TZ. */
function weekdayIndex(key: string): number {
  const utcDay = gameDateFromKey(key).getUTCDay();
  return utcDay === 0 ? 6 : utcDay - 1;
}

function shiftGameDateKey(key: string, deltaDays: number): string {
  const d = gameDateFromKey(key);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export type WeekBounds = {
  weekStart: string;
  weekEnd: string;
};

/** Игровая неделя рейтинга: понедельник … воскресенье (календарь MSK). */
export function weekBoundsForNow(
  now: Date,
  timeZone = "Europe/Moscow",
): WeekBounds {
  const today = gameDateKey(now, timeZone);
  const off = weekdayIndex(today);
  const weekStart = shiftGameDateKey(today, -off);
  const weekEnd = shiftGameDateKey(weekStart, 6);
  return { weekStart, weekEnd };
}

export type LeaderboardWeekEntry = {
  rank: number;
  displayName: string;
  score: number;
  badge: "gold" | "silver" | "bronze" | null;
};

export type LeaderboardWeekResponse = {
  weekStart: string;
  weekEnd: string;
  formula: {
    wClicks: number;
    wQuests: number;
    wStreak: number;
    wCombo: number;
    streakCap: number;
    note: string;
  };
  entries: LeaderboardWeekEntry[];
  me: {
    rank: number | null;
    score: number;
  } | null;
};
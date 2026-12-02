import { gameDateFromKey, weekBoundsForNow } from "@tapforge/shared";
import { env } from "../config/env.js";

export function previousWeekBounds(
  now = new Date(),
): { weekStart: string; weekEnd: string } {
  const current = weekBoundsForNow(now, env.GAME_TIMEZONE);
  const prevStart = gameDateFromKey(current.weekStart);
  prevStart.setUTCDate(prevStart.getUTCDate() - 7);
  const weekStart = prevStart.toISOString().slice(0, 10);
  const weekEndDate = gameDateFromKey(weekStart);
  weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 6);
  const weekEnd = weekEndDate.toISOString().slice(0, 10);
  return { weekStart, weekEnd };
}
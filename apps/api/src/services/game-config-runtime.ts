import { DEFAULT_DOUBLE_DAY_WEEKDAY, gameDateKey, gameWeekdayIndex } from "@tapforge/shared";
import { env } from "../config/env.js";
import { loadGameConfigRow } from "./game-config.js";

export async function doubleDayCoinMult(now = new Date()): Promise<number> {
  const row = await loadGameConfigRow();
  const weekday = row.doubleDayWeekday ?? DEFAULT_DOUBLE_DAY_WEEKDAY;
  const key = gameDateKey(now, env.GAME_TIMEZONE);
  return gameWeekdayIndex(key) === weekday ? 2 : 1;
}

export async function isDoubleDayActive(now = new Date()): Promise<boolean> {
  return (await doubleDayCoinMult(now)) > 1;
}
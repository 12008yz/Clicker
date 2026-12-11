import {
  DEFAULT_DOUBLE_DAY_WEEKDAY,
  DEFAULT_GAME_CONFIG,
  type GameConfigWeights,
} from "@tapforge/shared";
import type { GameConfig } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

const GAME_CONFIG_CACHE_TTL_MS = 60_000;

let seedDone = false;
let cachedMain: { row: GameConfig; expiresAt: number } | null = null;

export function invalidateGameConfigCache(): void {
  cachedMain = null;
}

export async function ensureGameConfigSeeded(): Promise<void> {
  if (seedDone) return;
  await prisma.gameConfig.upsert({
    where: { id: "main" },
    create: {
      id: "main",
      wClicks: DEFAULT_GAME_CONFIG.wClicks,
      wQuests: DEFAULT_GAME_CONFIG.wQuests,
      wStreak: DEFAULT_GAME_CONFIG.wStreak,
      wCombo: DEFAULT_GAME_CONFIG.wCombo,
      streakCap: DEFAULT_GAME_CONFIG.streakCap,
      doubleDayWeekday: DEFAULT_DOUBLE_DAY_WEEKDAY,
    },
    update: {},
  });
  seedDone = true;
}

async function loadGameConfigRowCached(): Promise<GameConfig> {
  await ensureGameConfigSeeded();
  const now = Date.now();
  if (cachedMain && cachedMain.expiresAt > now) {
    return cachedMain.row;
  }
  const row = await prisma.gameConfig.findUniqueOrThrow({ where: { id: "main" } });
  cachedMain = { row, expiresAt: now + GAME_CONFIG_CACHE_TTL_MS };
  return row;
}

export async function loadGameConfigRow() {
  return loadGameConfigRowCached();
}

export async function loadGameConfigWeights(): Promise<GameConfigWeights> {
  const row = await loadGameConfigRowCached();
  return {
    wClicks: row.wClicks,
    wQuests: row.wQuests,
    wStreak: row.wStreak,
    wCombo: row.wCombo,
    streakCap: row.streakCap,
  };
}
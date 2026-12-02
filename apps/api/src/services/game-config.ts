import {
  DEFAULT_DOUBLE_DAY_WEEKDAY,
  DEFAULT_GAME_CONFIG,
  type GameConfigWeights,
} from "@tapforge/shared";
import { prisma } from "../lib/prisma.js";

export async function ensureGameConfigSeeded(): Promise<void> {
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
}

export async function loadGameConfigRow() {
  await ensureGameConfigSeeded();
  return prisma.gameConfig.findUniqueOrThrow({ where: { id: "main" } });
}

export async function loadGameConfigWeights(): Promise<GameConfigWeights> {
  await ensureGameConfigSeeded();
  const row = await prisma.gameConfig.findUniqueOrThrow({ where: { id: "main" } });
  return {
    wClicks: row.wClicks,
    wQuests: row.wQuests,
    wStreak: row.wStreak,
    wCombo: row.wCombo,
    streakCap: row.streakCap,
  };
}
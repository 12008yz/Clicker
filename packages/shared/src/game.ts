export const CLICK_BATCH_MIN = 1;
export const CLICK_BATCH_MAX = 10;
export const OFFLINE_CAP_MS = 4 * 60 * 60 * 1000;
/** Доля ставки за тап в секунду офлайна (слоты — пассив слабый). */
export const OFFLINE_PCT_DEFAULT = 0.04;
/** Базовая монета за тап (дробная, копится через earnRemainderMilli). */
export const TAP_BASE_COINS = 0.1;
/** +монет к ставке за каждые 10 уровней. */
export const TAP_COINS_PER_10_LEVELS = 0.1;
export const AUTOCLICK_INTERVAL_MS = 1000;
export const AUTOCLICK_PER_TICK = 1;
/** Cap на один sync = офлайн-окно 8ч (анти-взрыв, не режет 2ч автоклик). */
export const AUTOCLICK_MAX_TICKS_PER_SYNC = 8 * 60 * 60;
export const RATE_LIMIT_PER_SEC = 20;
export const RATE_LIMIT_PER_MIN = 500;

export const ENERGY_MAX_DEFAULT = 1000;
export const ENERGY_REGEN_MS = 9000;
export const ENERGY_PER_TAP = 1;

export const SKU_AUTOCLICK_2H = "autoclick_2h";
export const SKU_MULT_X2_1H = "mult_x2_1h";
export const SKU_OFFLINE_FULL_8H = "offline_full_8h";
/** Офлайн с тратой энергии (полная ставка тапа, до 1 «клика»/с в простое). */
export const SKU_OFFLINE_ENERGY_8H = "offline_energy_8h";

/** День ×2 в game_config: 0=Пн … 6=Вс (MSK-календарь). */
export const DEFAULT_DOUBLE_DAY_WEEKDAY = 2;

/** Ранги как в «полной» игре: 9 ступеней, визуал персонажа. */
export const RANK_TIERS = [
  "Bronze",
  "Silver",
  "Steel",
  "Gold",
  "Platinum",
  "Mythril",
  "Epic",
  "Legend",
  "Forge Master",
] as const;

export type RankTier = (typeof RANK_TIERS)[number];

export function rankForLevel(level: number): {
  tier: RankTier;
  step: number;
  stepsInTier: number;
} {
  const idx = Math.min(RANK_TIERS.length - 1, Math.max(0, Math.floor((level - 1) / 5)));
  const tierStartLevel = idx * 5 + 1;
  const step = Math.min(5, Math.max(1, level - tierStartLevel + 1));
  return { tier: RANK_TIERS[idx], step, stepsInTier: 5 };
}

/** Визуальная стадия персонажа: 1 (<5), 2 (<15), 3 (дальше). */
export function characterStage(level: number): 1 | 2 | 3 {
  if (level < 5) return 1;
  if (level < 15) return 2;
  return 3;
}

export function coinsToNextLevel(level: number, xp: bigint): bigint {
  const need = xpRequiredForNextLevel(level);
  const left = need - xp;
  return left > 0n ? left : 0n;
}

export function estimateProfitPerTap(level: number): number {
  return baseClickValue(level);
}

export type CoinBoostRow = { sku: string; expiresAt: string };

/** ×2 от активного SKU mult_x2_1h (как coinMultFromBoosts на API). */
export function coinMultFromActiveBoosts(
  boosts: readonly CoinBoostRow[],
  nowMs = Date.now(),
): number {
  for (const b of boosts) {
    if (b.sku === SKU_MULT_X2_1H && Date.parse(b.expiresAt) > nowMs) return 2;
  }
  return 1;
}

/** Стек множителей монет: буст ×2 × день ×2 (как multStack на сервере). */
export function coinEarnStackMult(
  doubleDayActive: boolean,
  boosts: readonly CoinBoostRow[],
  nowMs = Date.now(),
): number {
  const dayMult = doubleDayActive ? 2 : 1;
  return coinMultFromActiveBoosts(boosts, nowMs) * dayMult;
}

/** Оценка пассивного дохода в час (офлайн 50% + автоклик если бы капал). */
export function estimateProfitPerHour(
  level: number,
  hasAutoclick: boolean,
): number {
  const tap = baseClickValue(level);
  if (hasAutoclick) {
    return Math.floor(
      tap * AUTOCLICK_PER_TICK * (3600_000 / AUTOCLICK_INTERVAL_MS),
    );
  }
  return Math.floor(tap * OFFLINE_PCT_DEFAULT * 3600);
}

/** Ставка в тысячных монеты (0.1 → 100). */
export function tapValueMilli(level: number): number {
  const lvl = Math.max(1, Math.floor(level));
  const baseMilli = Math.round(TAP_BASE_COINS * 1000);
  const stepMilli = Math.round(TAP_COINS_PER_10_LEVELS * 1000);
  return baseMilli + Math.floor(lvl / 10) * stepMilli;
}

export function baseClickValue(level: number): number {
  return tapValueMilli(level) / 1000;
}

export function xpRequiredForNextLevel(level: number): bigint {
  return BigInt(100 * Math.max(1, level));
}

export function applyXpGain(
  level: number,
  xp: bigint,
  gained: bigint,
): { level: number; xp: bigint } {
  let nextLevel = level;
  let nextXp = xp + gained;
  for (let guard = 0; guard < 10_000; guard++) {
    const need = xpRequiredForNextLevel(nextLevel);
    if (nextXp < need) break;
    nextXp -= need;
    nextLevel += 1;
  }
  return { level: nextLevel, xp: nextXp };
}

export function coinsForClicks(level: number, count: number, mult = 1): bigint {
  return settleClickEarn(level, count, mult, 0).coins;
}

/** Дробный combo (до ×10…) иначе теряется на низком baseClickValue. */
export function settleClickEarn(
  level: number,
  count: number,
  mult: number,
  remainderMilli: number,
): { coins: bigint; remainderMilli: number } {
  const rawMilli = Math.floor(tapValueMilli(level) * count * mult);
  const totalMilli = remainderMilli + rawMilli;
  return {
    coins: BigInt(Math.floor(totalMilli / 1000)),
    remainderMilli: totalMilli % 1000,
  };
}
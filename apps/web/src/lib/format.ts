import { comboMomentumMult, tapValueMilli } from "@tapforge/shared";

/** Короткое отображение ставки/тапа (+0.1, +1.2, не округлять 0.9 → 1). */
export function formatTapProfit(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n < 10) {
    const tenth = Math.round(n * 10) / 10;
    if (tenth < 1) return tenth.toFixed(1);
    if (Number.isInteger(tenth)) return String(tenth);
    return tenth.toFixed(1);
  }
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

/** Баланс: целые с пробелами + одна десятая через точку (123.8). */
export function formatCoinBalance(
  coins: string | bigint,
  remainderMilli = 0,
): string {
  const milli = Math.max(0, Math.min(999, Math.floor(remainderMilli)));
  let whole: bigint;
  try {
    whole = typeof coins === "bigint" ? coins : BigInt(coins);
  } catch {
    return String(coins);
  }
  const tenths = Math.floor(milli / 100);
  const wholeStr = whole.toLocaleString("ru-RU");
  return `${wholeStr}.${tenths}`;
}

/** Монеты + копилка + тапы в очереди (для шапки). */
export function formatCoinBalanceLive(
  coins: string,
  remainderMilli: number,
  level: number,
  comboStreak: number,
  pendingTaps: number,
  coinStackMult = 1,
): string {
  const { coins: projected, remainderMilli: rem } = projectBalanceWithPendingTaps(
    coins,
    remainderMilli,
    level,
    comboStreak,
    pendingTaps,
    coinStackMult,
  );
  return formatCoinBalance(projected, rem);
}

export function projectBalanceWithPendingTaps(
  coins: string,
  remainderMilli: number,
  level: number,
  comboStreak: number,
  pendingTaps: number,
  coinStackMult = 1,
): { coins: bigint; remainderMilli: number } {
  let rem = Math.max(0, Math.floor(remainderMilli));
  let whole: bigint;
  try {
    whole = BigInt(coins);
  } catch {
    return { coins: 0n, remainderMilli: 0 };
  }
  const stack = Math.max(1, coinStackMult);
  const pending = Math.max(0, Math.floor(pendingTaps));
  for (let i = 0; i < pending; i++) {
    const mult = comboMomentumMult(comboStreak + i + 1);
    rem += Math.floor(tapValueMilli(level) * mult * stack);
    if (rem >= 1000) {
      whole += BigInt(Math.floor(rem / 1000));
      rem %= 1000;
    }
  }
  return { coins: whole, remainderMilli: rem };
}

/** Для лавки/квестов: целые или K/M. */
export function formatCoins(coins: string | number): string {
  const n = typeof coins === "number" ? coins : Number(coins);
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n < 10) return formatTapProfit(n);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.floor(n));
}
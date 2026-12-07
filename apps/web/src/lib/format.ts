/** Короткое отображение ставки/тапа (0.2, 0.6, 12). */
export function formatTapProfit(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n < 10) {
    const one = Math.round(n * 10) / 10;
    return Number.isInteger(one) ? String(one) : one.toFixed(1);
  }
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

export function formatCoins(coins: string): string {
  const n = Number(coins);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  if (n > 0 && n < 1) return n.toFixed(1);
  return String(Math.floor(n));
}
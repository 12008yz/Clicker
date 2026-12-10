/** Доля earned, пришедшая именно от SKU mult (без дня ×2). */
export function coinsAttributedToMultBoost(
  earned: bigint,
  boostMult: number,
): bigint {
  if (boostMult <= 1 || earned <= 0n) return 0n;
  return (earned * BigInt(boostMult - 1)) / BigInt(boostMult);
}
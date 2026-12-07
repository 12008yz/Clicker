import type { LootReward } from "@tapforge/shared";

export function lootRewardCoins(reward: LootReward): bigint {
  if (reward.kind === "coins" && reward.coins) {
    try {
      return BigInt(reward.coins);
    } catch {
      return 0n;
    }
  }
  return 0n;
}

/** Итоговый баланс с сервера минус выигрыш = баланс после ставки, до зачисления приза. */
export function balanceAfterBet(finalCoins: string, winCoins: bigint): string {
  return (BigInt(finalCoins) - winCoins).toString();
}

export function balanceAfterFee(current: bigint, fee: bigint): string {
  return fee > 0n ? (current - fee).toString() : current.toString();
}
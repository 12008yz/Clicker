import type { LootReward } from "@tapforge/shared";
import { CoinIcon } from "./CoinIcon";

type RewardGlyphSource = Pick<LootReward, "kind" | "emoji" | "coins">;

/** Заменяем только «монетные» эмодзи; декоративные (✨, ⚡, …) оставляем. */
export function shouldUseCoinIcon(reward: RewardGlyphSource): boolean {
  return (
    reward.kind === "coins" &&
    (reward.emoji === "🪙" || reward.emoji === "💰")
  );
}

type Props = {
  reward: RewardGlyphSource;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
};

export function LootRewardGlyph({ reward, size = "sm", className }: Props) {
  if (shouldUseCoinIcon(reward)) {
    return <CoinIcon size={size} className={className} />;
  }
  return (
    <span className={className} aria-hidden>
      {reward.emoji}
    </span>
  );
}
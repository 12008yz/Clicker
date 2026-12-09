import type { LootReward } from "./loot.js";
import { lootVoucherEmoji } from "./loot.js";

/** Учитываются только успешные POST /game/click (не автоклик с sync). */
export const SIGNUP_MILESTONE_CLICKS = 250;

export const SIGNUP_MILESTONE_LOOT_SOURCE = "signup_milestone";

/** Фактический приз в карточке и в loot_wins. */
export const SIGNUP_MILESTONE_GRAM_TITLE = "0.1 GRAM";

/** Подпись прогресс-бара до выдачи — без раскрытия номинала. */
export const SIGNUP_MILESTONE_PROGRESS_LABEL = "Подарок";

export function signupMilestoneLootReward(): LootReward {
  return {
    kind: "voucher",
    title: SIGNUP_MILESTONE_GRAM_TITLE,
    emoji: lootVoucherEmoji("gram_voucher"),
    voucherId: "gram_voucher",
  };
}

export function crossesSignupMilestone(
  prevTotal: number,
  added: number,
): boolean {
  if (added <= 0) return false;
  const target = SIGNUP_MILESTONE_CLICKS;
  return prevTotal < target && prevTotal + added >= target;
}
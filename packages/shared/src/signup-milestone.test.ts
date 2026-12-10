import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCaseRouletteSequence,
  LOOT_CASE_ROULETTE_WIN_INDEX_MIN,
  LOOT_CASE_ROULETTE_WIN_INDEX_MAX,
  LOOT_CASE_STANDARD_ID,
} from "./loot.js";
import {
  SIGNUP_MILESTONE_CLICKS,
  SIGNUP_MILESTONE_GRAM_TITLE,
  crossesSignupMilestone,
  signupMilestoneLootReward,
} from "./signup-milestone.js";

describe("signup milestone", () => {
  it("reward is gram voucher", () => {
    const r = signupMilestoneLootReward();
    assert.equal(r.kind, "voucher");
    assert.equal(r.voucherId, "gram_voucher");
    assert.equal(r.title, SIGNUP_MILESTONE_GRAM_TITLE);
  });

  it("case roulette stops on signup reward", () => {
    const reward = signupMilestoneLootReward();
    const { items, winIndex } = buildCaseRouletteSequence(
      LOOT_CASE_STANDARD_ID,
      reward,
      () => 0.5,
    );
    assert.ok(winIndex >= LOOT_CASE_ROULETTE_WIN_INDEX_MIN);
    assert.ok(winIndex <= LOOT_CASE_ROULETTE_WIN_INDEX_MAX);
    assert.deepEqual(items[winIndex], reward);
    assert.equal(items[winIndex]?.title, "0.1 GRAM");
  });

  it("crosses exactly at threshold", () => {
    assert.equal(
      crossesSignupMilestone(SIGNUP_MILESTONE_CLICKS - 1, 1),
      true,
    );
    assert.equal(
      crossesSignupMilestone(SIGNUP_MILESTONE_CLICKS - 5, 5),
      true,
    );
    assert.equal(crossesSignupMilestone(SIGNUP_MILESTONE_CLICKS, 1), false);
    assert.equal(crossesSignupMilestone(0, 0), false);
    assert.equal(
      crossesSignupMilestone(SIGNUP_MILESTONE_CLICKS - 10, 5),
      false,
    );
  });
});
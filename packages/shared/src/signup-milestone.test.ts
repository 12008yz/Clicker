import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SIGNUP_MILESTONE_CLICKS,
  crossesSignupMilestone,
  signupMilestoneLootReward,
} from "./signup-milestone.js";

describe("signup milestone", () => {
  it("reward is gram voucher", () => {
    const r = signupMilestoneLootReward();
    assert.equal(r.kind, "voucher");
    assert.equal(r.voucherId, "gram_voucher");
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
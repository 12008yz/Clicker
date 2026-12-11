import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  LOOT_REFERRAL_CASE_TIERS,
  rollReferralCase,
  settleReferralTapCommission,
} from "./referral-reward.js";

describe("referral case", () => {
  it("has no coin drops", () => {
    for (const tier of LOOT_REFERRAL_CASE_TIERS) {
      assert.notEqual(tier.reward.kind, "coins");
    }
  });

  it("rolls vouchers", () => {
    const r = rollReferralCase(() => 0.5);
    assert.equal(r.kind, "voucher");
  });
});

describe("referral tap commission", () => {
  it("accrues 0.2% with remainder", () => {
    let acc = 0n;
    let total = 0n;
    for (let i = 0; i < 500; i++) {
      const step = settleReferralTapCommission(1n, acc);
      acc = step.acc;
      total += step.payout;
    }
    assert.equal(total, 1n);
  });
});
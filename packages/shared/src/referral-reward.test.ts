import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  LOOT_REFERRAL_CASE_TIERS,
  rollReferralCase,
  settleReferralTapCommission,
} from "./referral-reward.js";
import { refereeEligibleForNewReferral } from "./referral.js";

describe("refereeEligibleForNewReferral", () => {
  const fresh = {
    totalClicks: 0,
    streakDays: 0,
    coins: 0n,
    diamonds: 0n,
    lastActiveAt: null,
  };

  it("allows brand-new profile", () => {
    assert.equal(refereeEligibleForNewReferral(fresh), true);
  });

  it("rejects played accounts", () => {
    assert.equal(
      refereeEligibleForNewReferral({ ...fresh, streakDays: 2 }),
      false,
    );
    assert.equal(
      refereeEligibleForNewReferral({ ...fresh, totalClicks: 1 }),
      false,
    );
    assert.equal(
      refereeEligibleForNewReferral({ ...fresh, coins: 10n }),
      false,
    );
    assert.equal(
      refereeEligibleForNewReferral({
        ...fresh,
        lastActiveAt: new Date("2026-01-01"),
      }),
      false,
    );
  });
});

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
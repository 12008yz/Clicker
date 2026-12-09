import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  baseClickValue,
  coinEarnStackMult,
  coinsForClicks,
  settleClickEarn,
  SKU_MULT_X2_1H,
} from "./game.js";

describe("coinsForClicks", () => {
  it("handles fractional combo mult without BigInt throw", () => {
    const earned = coinsForClicks(10, 3, 1.05);
    assert.equal(earned, 0n);
    assert.equal(
      settleClickEarn(10, 3, 1.05, 0).remainderMilli,
      630,
    );
  });

  it("uses full integer mult", () => {
    assert.equal(coinsForClicks(1, 10, 1), 1n);
  });
});

describe("coinEarnStackMult", () => {
  it("stacks double day and mult boost", () => {
    const future = new Date(Date.now() + 60_000).toISOString();
    assert.equal(coinEarnStackMult(false, []), 1);
    assert.equal(coinEarnStackMult(true, []), 2);
    assert.equal(
      coinEarnStackMult(true, [{ sku: SKU_MULT_X2_1H, expiresAt: future }]),
      4,
    );
  });
});

describe("baseClickValue", () => {
  it("starts at 0.1 and adds 0.1 per 10 levels", () => {
    assert.equal(baseClickValue(1), 0.1);
    assert.equal(baseClickValue(9), 0.1);
    assert.equal(baseClickValue(10), 0.2);
    assert.equal(baseClickValue(43), 0.5);
  });
});

describe("settleClickEarn", () => {
  it("banks fractional combo into remainder then pays a whole coin", () => {
    let rem = 0;
    let total = 0n;
    for (let i = 0; i < 20; i++) {
      const r = settleClickEarn(1, 1, 1.05, rem);
      rem = r.remainderMilli;
      total += r.coins;
    }
    assert.equal(total, 2n);
    assert.equal(rem, 100);
  });
});
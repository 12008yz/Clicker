import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { coinsForClicks, settleClickEarn } from "./game.js";

describe("coinsForClicks", () => {
  it("handles fractional combo mult without BigInt throw", () => {
    const earned = coinsForClicks(10, 3, 1.05);
    assert.equal(earned, 6n);
  });

  it("uses full integer mult", () => {
    assert.equal(coinsForClicks(1, 10, 1), 10n);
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
    assert.equal(total, 21n);
  });
});
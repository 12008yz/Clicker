import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  baseClickValue,
  coinsForClicks,
  settleClickEarn,
} from "./game.js";

describe("coinsForClicks", () => {
  it("handles fractional combo mult without BigInt throw", () => {
    const earned = coinsForClicks(10, 3, 1.05);
    assert.equal(earned, 0n);
    assert.equal(
      settleClickEarn(10, 3, 1.05, 0).remainderMilli,
      945,
    );
  });

  it("uses full integer mult", () => {
    assert.equal(coinsForClicks(1, 10, 1), 2n);
  });
});

describe("baseClickValue", () => {
  it("starts at 0.2 and adds 0.1 per 10 levels", () => {
    assert.equal(baseClickValue(1), 0.2);
    assert.equal(baseClickValue(9), 0.2);
    assert.equal(baseClickValue(10), 0.3);
    assert.equal(baseClickValue(43), 0.6);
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
    assert.equal(total, 4n);
    assert.equal(rem, 200);
  });
});
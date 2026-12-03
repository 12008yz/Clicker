import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { COINS_PER_DIAMOND, coinsForDiamondCount } from "./exchange.js";

describe("coinsForDiamondCount", () => {
  it("scales with COINS_PER_DIAMOND", () => {
    assert.equal(coinsForDiamondCount(1), BigInt(COINS_PER_DIAMOND));
    assert.equal(coinsForDiamondCount(5), BigInt(COINS_PER_DIAMOND * 5));
  });

  it("rejects invalid counts", () => {
    assert.equal(coinsForDiamondCount(0), 0n);
    assert.equal(coinsForDiamondCount(-1), 0n);
    assert.equal(coinsForDiamondCount(1.5), 0n);
  });
});
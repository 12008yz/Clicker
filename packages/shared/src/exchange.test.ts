import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  COINS_PER_DIAMOND,
  EXCHANGE_DIAMONDS_MAX_PER_REQUEST,
  coinsForDiamondCount,
  maxDiamondsForCoins,
} from "./exchange.js";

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

describe("maxDiamondsForCoins", () => {
  it("caps by balance and per-request limit", () => {
    assert.equal(maxDiamondsForCoins(0n), 0);
    assert.equal(maxDiamondsForCoins(9_999n), 0);
    assert.equal(maxDiamondsForCoins(10_000n), 1);
    assert.equal(maxDiamondsForCoins(250_000n), 25);
    assert.equal(
      maxDiamondsForCoins(
        BigInt(COINS_PER_DIAMOND) * BigInt(EXCHANGE_DIAMONDS_MAX_PER_REQUEST + 50),
      ),
      EXCHANGE_DIAMONDS_MAX_PER_REQUEST,
    );
  });
});
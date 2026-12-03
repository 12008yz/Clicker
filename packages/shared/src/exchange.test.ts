import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  COINS_PER_DIAMOND,
  EXCHANGE_DIAMONDS_MAX_PER_REQUEST,
  coinsForDiamondCount,
  EXCHANGE_DIAMONDS_WEEKLY_CAP,
  exchangeDiamondsHeadroom,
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
    assert.equal(maxDiamondsForCoins(49_999n), 0);
    assert.equal(maxDiamondsForCoins(50_000n), 1);
    assert.equal(maxDiamondsForCoins(500_000n), 10);
    assert.equal(
      maxDiamondsForCoins(
        BigInt(COINS_PER_DIAMOND) * BigInt(EXCHANGE_DIAMONDS_MAX_PER_REQUEST + 50),
      ),
      EXCHANGE_DIAMONDS_MAX_PER_REQUEST,
    );
  });

  it("respects weekly headroom", () => {
    assert.equal(maxDiamondsForCoins(500_000n, COINS_PER_DIAMOND, 2), 2);
    assert.equal(maxDiamondsForCoins(500_000n, COINS_PER_DIAMOND, 0), 0);
  });
});

describe("exchangeDiamondsHeadroom", () => {
  it("subtracts minted from weekly cap", () => {
    assert.equal(exchangeDiamondsHeadroom(0), EXCHANGE_DIAMONDS_WEEKLY_CAP);
    assert.equal(exchangeDiamondsHeadroom(3), EXCHANGE_DIAMONDS_WEEKLY_CAP - 3);
    assert.equal(exchangeDiamondsHeadroom(99), 0);
  });
});
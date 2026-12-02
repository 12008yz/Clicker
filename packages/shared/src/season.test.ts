import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  parseSeasonPremiumSku,
  seasonPremiumSku,
  seasonXpFromCoins,
} from "./season.js";

describe("seasonPremiumSku", () => {
  it("round-trips parse", () => {
    const id = "forge-s1";
    const sku = seasonPremiumSku(id);
    assert.equal(parseSeasonPremiumSku(sku), id);
    assert.equal(parseSeasonPremiumSku("autoclick_2h"), null);
  });
});

describe("seasonXpFromCoins", () => {
  it("returns 0 for zero", () => {
    assert.equal(seasonXpFromCoins(0n), 0);
  });

  it("scales with coins", () => {
    assert.equal(seasonXpFromCoins(50n), 1);
    assert.equal(seasonXpFromCoins(99n), 1);
    assert.equal(seasonXpFromCoins(100n), 2);
    assert.equal(seasonXpFromCoins(500n), 10);
  });
});
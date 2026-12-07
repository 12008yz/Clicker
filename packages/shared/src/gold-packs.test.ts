import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  GOLD_PACK_CATALOG,
  GOLD_PACK_COINS_PER_STAR_MAX,
  GOLD_PACK_COINS_PER_STAR_MIN,
  goldPackCoinsPerStar,
  expectedVoucherLiabilityStarsPerGoldSpent,
  isGoldPackOperatorProfitable,
  lootStandardCaseVoucherLiabilityStarsPerOpen,
  lootWheelVoucherLiabilityStarsPerSpin,
  maxGoldPerStarForOperatorMargin,
} from "./gold-packs.js";
import {
  LOOT_CASE_STANDARD_COST_COINS,
  LOOT_WHEEL_COST_COINS,
  lootCaseCoinsExpected,
  lootWheelCoinsExpected,
} from "./loot.js";

describe("loot EV (sanity)", () => {
  it("wheel RTP монет ниже цены спина", () => {
    assert.ok(lootWheelCoinsExpected() < LOOT_WHEEL_COST_COINS * 0.35);
    assert.ok(lootWheelVoucherLiabilityStarsPerSpin() > 0);
  });

  it("club case RTP монет ниже цены", () => {
    assert.ok(
      lootCaseCoinsExpected("standard") < LOOT_CASE_STANDARD_COST_COINS * 0.68,
    );
    assert.ok(lootStandardCaseVoucherLiabilityStarsPerOpen() > 0);
  });
});

describe("GOLD_PACK_CATALOG", () => {
  it("rates stay within configured band and improve with tier", () => {
    const rates = GOLD_PACK_CATALOG.map((p) => goldPackCoinsPerStar(p));
    const cap = maxGoldPerStarForOperatorMargin();
    for (const r of rates) {
      assert.ok(r >= GOLD_PACK_COINS_PER_STAR_MIN * 0.98);
      assert.ok(r <= GOLD_PACK_COINS_PER_STAR_MAX * 1.02);
      assert.ok(r <= cap * 1.02, `rate ${r} exceeds margin cap ${cap}`);
    }
    for (let i = 1; i < rates.length; i++) {
      assert.ok(rates[i]! >= rates[i - 1]! * 0.98);
    }
  });

  it("every pack keeps operator in plus vs expected voucher reserve", () => {
    for (const pack of GOLD_PACK_CATALOG) {
      assert.ok(
        isGoldPackOperatorProfitable(pack),
        `pack ${pack.sku} fails margin check`,
      );
    }
  });

  it("top pack does not grant half a million for 500 stars", () => {
    const top = GOLD_PACK_CATALOG[GOLD_PACK_CATALOG.length - 1]!;
    assert.equal(top.starsPrice, 500);
    assert.ok(Number(top.coinsGrant) < 200_000);
  });

  it("entry pack buys less than forty wheel spins", () => {
    const entry = GOLD_PACK_CATALOG[0]!;
    const spins = Number(entry.coinsGrant) / LOOT_WHEEL_COST_COINS;
    assert.ok(spins < 40);
    assert.ok(spins >= 4);
  });
});

describe("gold spend liability model", () => {
  it("documents expected voucher Stars per gold spent", () => {
    const l = expectedVoucherLiabilityStarsPerGoldSpent();
    assert.ok(l > 0.002 && l < 0.006);
  });
});
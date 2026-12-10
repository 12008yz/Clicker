import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SKU_ENERGY_CAP_X2_2H,
  SKU_ENERGY_REGEN_X3_2H,
  effectiveEnergyMax,
  effectiveEnergyRegenMs,
  energyAfterCapBoostPurchase,
  energyBoostMods,
  ENERGY_CAP_BOOST_PURCHASE_BONUS,
} from "./energy-boost.js";
import {
  ENERGY_REGEN_MS,
  SKU_MULT_X2_1H,
  coinEarnStackMult,
} from "./game.js";

describe("energyBoostMods", () => {
  const future = new Date(Date.now() + 60_000).toISOString();
  const past = new Date(Date.now() - 60_000).toISOString();

  it("defaults without boosts", () => {
    assert.deepEqual(energyBoostMods([]), { regenMult: 1, maxMult: 1 });
  });

  it("applies regen x3 and cap x2 together", () => {
    const mods = energyBoostMods([
      { sku: SKU_ENERGY_REGEN_X3_2H, expiresAt: future },
      { sku: SKU_ENERGY_CAP_X2_2H, expiresAt: future },
    ]);
    assert.equal(mods.regenMult, 3);
    assert.equal(mods.maxMult, 2);
  });

  it("ignores expired boosts", () => {
    const mods = energyBoostMods([
      { sku: SKU_ENERGY_REGEN_X3_2H, expiresAt: past },
    ]);
    assert.equal(mods.regenMult, 1);
  });
});

describe("energyAfterCapBoostPurchase", () => {
  const capMods = { regenMult: 1, maxMult: 2 };

  it("adds 500 and respects doubled cap", () => {
    assert.equal(
      energyAfterCapBoostPurchase(1000, 1000, capMods),
      1000 + ENERGY_CAP_BOOST_PURCHASE_BONUS,
    );
    assert.equal(
      energyAfterCapBoostPurchase(1800, 1000, capMods),
      2000,
    );
  });

  it("works from partial energy", () => {
    assert.equal(energyAfterCapBoostPurchase(50, 1000, capMods), 550);
  });
});

describe("effectiveEnergyMax", () => {
  it("doubles base cap", () => {
    assert.equal(
      effectiveEnergyMax(1000, { regenMult: 1, maxMult: 2 }),
      2000,
    );
  });
});

describe("effectiveEnergyRegenMs", () => {
  it("triples regen speed", () => {
    assert.equal(
      effectiveEnergyRegenMs(ENERGY_REGEN_MS, { regenMult: 3, maxMult: 1 }),
      3000,
    );
  });
});

describe("coin boost independence", () => {
  it("energy SKUs do not change coin mult stack", () => {
    const future = new Date(Date.now() + 60_000).toISOString();
    assert.equal(
      coinEarnStackMult(false, [
        { sku: SKU_ENERGY_REGEN_X3_2H, expiresAt: future },
        { sku: SKU_ENERGY_CAP_X2_2H, expiresAt: future },
      ]),
      1,
    );
    assert.equal(
      coinEarnStackMult(false, [
        { sku: SKU_ENERGY_REGEN_X3_2H, expiresAt: future },
        { sku: SKU_MULT_X2_1H, expiresAt: future },
      ]),
      2,
    );
  });
});
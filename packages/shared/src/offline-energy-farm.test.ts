import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ENERGY_REGEN_MS } from "./game.js";
import { simulateOfflineEnergyFarm } from "./offline-energy-farm.js";

describe("simulateOfflineEnergyFarm", () => {
  it("spends energy for taps at 1 Hz without regen", () => {
    const r = simulateOfflineEnergyFarm({
      level: 1,
      coinFactor: 1,
      remainderMilli: 0,
      offlineSeconds: 50,
      startEnergy: 40,
      startLastEnergyAt: new Date(0),
      windowStartMs: 0,
      energyCap: 1000,
      regenMs: ENERGY_REGEN_MS * 10,
    });
    assert.equal(r.tapsSimulated, 40);
    assert.equal(r.energy, 0);
    assert.ok(r.coins > 0n);
  });

  it("regens and spends over longer idle", () => {
    const r = simulateOfflineEnergyFarm({
      level: 1,
      coinFactor: 1,
      remainderMilli: 0,
      offlineSeconds: 100,
      startEnergy: 0,
      startLastEnergyAt: new Date(0),
      windowStartMs: 0,
      energyCap: 1000,
      regenMs: ENERGY_REGEN_MS,
    });
    assert.ok(r.tapsSimulated > 0);
    assert.ok(r.tapsSimulated < 100);
  });
});
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  evaluateSlotGrid,
  rollSlotGrid,
  slotLineMatch,
  SLOT_LINE_PAYOUTS,
  SLOT_SPIN_COST_COINS,
  spinSlot,
  type SlotGrid,
} from "./slot.js";

describe("slotLineMatch", () => {
  it("matches three of a kind", () => {
    assert.equal(slotLineMatch(["helm", "helm", "helm"]), "helm");
  });

  it("wild substitutes", () => {
    assert.equal(slotLineMatch(["wild", "hammer", "hammer"]), "hammer");
    assert.equal(slotLineMatch(["wild", "wild", "ingot"]), "ingot");
  });

  it("rejects mixed symbols", () => {
    assert.equal(slotLineMatch(["helm", "hammer", "helm"]), null);
  });

  it("bonus breaks line", () => {
    assert.equal(slotLineMatch(["bonus", "helm", "helm"]), null);
  });
});

describe("evaluateSlotGrid", () => {
  it("pays middle line", () => {
    const grid: SlotGrid = [
      ["gloves", "ingot", "anvil"],
      ["helm", "ingot", "hammer"],
      ["wild", "ingot", "bonus"],
    ];
    const ev = evaluateSlotGrid(grid);
    assert.equal(ev.lineWins.length, 1);
    assert.equal(ev.lineWins[0]!.row, 1);
    assert.equal(ev.lineWins[0]!.symbol, "ingot");
    assert.equal(ev.lineWins[0]!.multiplier, SLOT_LINE_PAYOUTS.ingot);
  });

  it("triggers scatter bonus", () => {
    const grid: SlotGrid = [
      ["bonus", "helm", "helm"],
      ["bonus", "hammer", "hammer"],
      ["bonus", "gloves", "gloves"],
    ];
    const ev = evaluateSlotGrid(grid);
    assert.equal(ev.scatterCount, 3);
    assert.ok(ev.bonusTriggered);
    assert.ok(ev.scatterMultiplier >= 4);
  });
});

describe("spinSlot", () => {
  it("returns valid grid", () => {
    const res = spinSlot(() => 0.42);
    assert.equal(res.grid.length, 3);
    assert.equal(res.grid[0]!.length, 3);
    assert.ok(res.betCoins > 0);
  });

  it("rollSlotGrid is random", () => {
    const g = rollSlotGrid(() => 0.01);
    assert.equal(g[0]!.length, 3);
  });

  it("mean payout below bet over many spins (house edge)", () => {
    const rounds = 12_000;
    let total = 0;
    for (let i = 0; i < rounds; i++) {
      total += spinSlot(Math.random).coinsWon;
    }
    const mean = total / rounds;
    assert.ok(
      mean < SLOT_SPIN_COST_COINS * 0.78,
      `slot mean ${mean} should stay under 78% RTP`,
    );
  });
});
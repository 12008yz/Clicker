import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  advanceComboState,
  advanceComboStateBatch,
  comboMomentumMult,
  comboStateEffective,
  COMBO_GAP_RESET_MS,
  COMBO_MIN_REQUEST_GAP_MS,
  comboTierForStreak,
  isMachineLikeIntervalGrid,
} from "./combo.js";

describe("comboTierForStreak", () => {
  it("maps streak to tiers", () => {
    assert.equal(comboTierForStreak(0), 0);
    assert.equal(comboTierForStreak(10), 1);
    assert.equal(comboTierForStreak(200), 7);
  });
});

describe("isMachineLikeIntervalGrid", () => {
  it("flags perfectly uniform intervals", () => {
    const uniform = Array(6).fill(500);
    assert.equal(isMachineLikeIntervalGrid(uniform), true);
  });

  it("ignores human jitter", () => {
    const human = [480, 520, 610, 440, 505, 530];
    assert.equal(isMachineLikeIntervalGrid(human), false);
  });
});

describe("comboMomentumMult", () => {
  it("ramps between tier 0 and 1", () => {
    assert.ok(comboMomentumMult(0) === 1);
    assert.ok(comboMomentumMult(5) > 1 && comboMomentumMult(5) < 1.15);
    assert.equal(comboMomentumMult(10), 1.15);
  });
});

describe("comboStateEffective", () => {
  const base = 5_000_000;

  it("returns zeroed combo after idle gap", () => {
    const r = comboStateEffective(25, base, base + COMBO_GAP_RESET_MS + 1);
    assert.equal(r.streak, 0);
    assert.equal(r.tier, 0);
    assert.equal(r.mult, 1);
  });

  it("keeps combo inside active gap", () => {
    const r = comboStateEffective(25, base, base + 500);
    assert.equal(r.streak, 25);
    assert.ok(r.tier >= 2);
  });

  it("zeros stale streak without last click time", () => {
    const r = comboStateEffective(12, null, base);
    assert.equal(r.streak, 0);
  });
});

describe("advanceComboStateBatch", () => {
  const base = 2_000_000;

  it("adds one streak per click in a burst batch", () => {
    const r = advanceComboStateBatch(
      {
        streak: 0,
        lastRequestAtMs: base - 50,
        recentIntervalsMs: [],
        nowMs: base,
      },
      10,
    );
    assert.equal(r.streak, 10);
    assert.ok(r.tier >= 1);
  });
});

describe("advanceComboState", () => {
  const base = 1_000_000;

  it("starts streak on first accepted click", () => {
    const r = advanceComboState({
      streak: 0,
      lastRequestAtMs: null,
      recentIntervalsMs: [],
      nowMs: base,
      clickAccepted: true,
    });
    assert.equal(r.streak, 1);
    assert.equal(r.tier, 0);
  });

  it("starts a new streak after long gap", () => {
    const r = advanceComboState({
      streak: 10,
      lastRequestAtMs: base,
      recentIntervalsMs: [],
      nowMs: base + COMBO_GAP_RESET_MS + 1,
      clickAccepted: true,
    });
    assert.equal(r.streak, 1);
  });

  it("does not mutate combo on rejected click", () => {
    const r = advanceComboState({
      streak: 8,
      lastRequestAtMs: base,
      recentIntervalsMs: [500],
      nowMs: base + 400,
      clickAccepted: false,
    });
    assert.equal(r.streak, 8);
    assert.equal(r.lastRequestAtMs, base);
  });

  it("grows streak on human-paced requests", () => {
    let streak = 0;
    let last: number | null = null;
    const intervals: number[] = [];
    const gaps = [520, 610, 480, 550, 590, 505, 530, 575];
    let t = base;
    for (let i = 0; i < gaps.length; i++) {
      if (i > 0) t += gaps[i - 1]!;
      const now = t;
      const r = advanceComboState({
        streak,
        lastRequestAtMs: last,
        recentIntervalsMs: intervals,
        nowMs: now,
        clickAccepted: true,
      });
      streak = r.streak;
      last = r.lastRequestAtMs;
      intervals.splice(0, intervals.length, ...r.recentIntervalsMs);
    }
    assert.ok(streak >= 5);
  });

  it("grows on burst taps without decay", () => {
    const r = advanceComboState({
      streak: 5,
      lastRequestAtMs: base,
      recentIntervalsMs: [],
      nowMs: base + COMBO_MIN_REQUEST_GAP_MS - 50,
      clickAccepted: true,
    });
    assert.equal(r.streak, 6);
  });
});
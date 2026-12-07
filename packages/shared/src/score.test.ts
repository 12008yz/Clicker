import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  activityClicksFromOfflineCoins,
  computeActivityScore,
  DEFAULT_GAME_CONFIG,
  type WeeklyScoreInput,
} from "./score.js";

function baseInput(over: Partial<WeeklyScoreInput> = {}): WeeklyScoreInput {
  return {
    validClicks: 100,
    questPoints: 10,
    streakDays: 3,
    comboTierSum: 5,
    banned: false,
    fraudSuspect: false,
    ...over,
  };
}

describe("activityClicksFromOfflineCoins", () => {
  it("matches whole coins", () => {
    assert.equal(activityClicksFromOfflineCoins(57n), 57);
    assert.equal(activityClicksFromOfflineCoins(0n), 0);
  });
});

describe("computeActivityScore", () => {
  it("applies weights", () => {
    const score = computeActivityScore(baseInput(), DEFAULT_GAME_CONFIG);
    const expected =
      1 * 100 + 8 * 10 + 40 * 3 + 25 * 5;
    assert.equal(score, expected);
  });

  it("caps streak part", () => {
    const score = computeActivityScore(
      baseInput({ streakDays: 30 }),
      DEFAULT_GAME_CONFIG,
    );
    const expected =
      100 + 80 + 40 * DEFAULT_GAME_CONFIG.streakCap + 125;
    assert.equal(score, expected);
  });

  it("zeros banned and fraud for prizes", () => {
    assert.equal(computeActivityScore(baseInput({ banned: true }), DEFAULT_GAME_CONFIG), 0);
    assert.equal(
      computeActivityScore(baseInput({ fraudSuspect: true }), DEFAULT_GAME_CONFIG),
      0,
    );
  });

  it("keeps fraud score for leaderboard display", () => {
    const score = computeActivityScore(
      baseInput({ fraudSuspect: true }),
      DEFAULT_GAME_CONFIG,
      { forPrize: false },
    );
    assert.equal(score, 100 + 80 + 120 + 125);
  });
});
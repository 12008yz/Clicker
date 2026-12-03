import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCaseRouletteSequence,
  LOOT_CASE_ROULETTE_WIN_INDEX,
  LOOT_CASE_STANDARD_ID,
  LOOT_WHEEL_SEGMENTS,
  LOOT_WELCOME_CASE_TIERS,
  pickWeighted,
  rollCase,
  rollWheel,
  wheelSegmentIndex,
  LOOT_CASE_WELCOME_ID,
} from "./loot.js";

describe("pickWeighted", () => {
  it("returns only item when one entry", () => {
    type Row = { weight: number; id: string };
    assert.equal(
      pickWeighted([{ weight: 1, id: "a" }] satisfies Row[], () => 0.5).id,
      "a",
    );
  });
});

describe("rollWheel", () => {
  it("returns a known segment", () => {
    const seg = rollWheel(() => 0.01);
    assert.ok(LOOT_WHEEL_SEGMENTS.some((s) => s.id === seg.id));
  });

  it("maps segment id to index", () => {
    const seg = LOOT_WHEEL_SEGMENTS[0]!;
    assert.equal(wheelSegmentIndex(seg.id), 0);
  });
});

describe("rollCase", () => {
  it("welcome pool always has rewards", () => {
    const r = rollCase(LOOT_CASE_WELCOME_ID, () => 0.99);
    assert.ok(r.title.length > 0);
    assert.ok(LOOT_WELCOME_CASE_TIERS.length >= 3);
  });
});

describe("buildCaseRouletteSequence", () => {
  it("pins server reward at win index", () => {
    const reward = rollCase(LOOT_CASE_STANDARD_ID, () => 0.2);
    const { items, winIndex } = buildCaseRouletteSequence(
      LOOT_CASE_STANDARD_ID,
      reward,
    );
    assert.equal(winIndex, LOOT_CASE_ROULETTE_WIN_INDEX);
    assert.equal(items[winIndex]?.title, reward.title);
  });
});
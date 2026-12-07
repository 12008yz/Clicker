import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCaseRouletteSequence,
  isWelcomeCaseAvailableToday,
  LOOT_CASE_ROULETTE_WIN_INDEX_MAX,
  LOOT_CASE_ROULETTE_WIN_INDEX_MIN,
  LOOT_CASE_COINS_HIGH,
  LOOT_CASE_COINS_LOW,
  LOOT_CASE_STANDARD_COST_COINS,
  LOOT_CASE_STANDARD_ID,
  LOOT_CASE_WELCOME_ID,
  LOOT_STANDARD_CASE_TIERS,
  LOOT_WELCOME_CASE_COINS_HIGH,
  LOOT_WELCOME_CASE_COINS_LOW,
  LOOT_WHEEL_COST_COINS,
  LOOT_WHEEL_SEGMENTS,
  LOOT_WELCOME_CASE_TIERS,
  lootCaseCoinsExpected,
  lootWheelCoinsExpected,
  pickWeighted,
  rollCase,
  rollWheel,
  wheelSegmentIndex,
  isLootRewardWithdrawable,
  lootWithdrawUi,
} from "./loot.js";

describe("loot withdraw rules", () => {
  it("only vouchers are withdrawable", () => {
    assert.equal(
      isLootRewardWithdrawable({
        kind: "coins",
        title: "100 монет",
        emoji: "🪙",
        coins: "100",
      }),
      false,
    );
    assert.equal(
      isLootRewardWithdrawable({
        kind: "voucher",
        title: "Подарок",
        emoji: "🎁",
        voucherId: "gift_voucher",
      }),
      true,
    );
    assert.equal(
      isLootRewardWithdrawable({
        kind: "voucher",
        title: "NFT (скоро)",
        emoji: "🎭",
      }),
      true,
    );
  });

  it("lootWithdrawUi hides withdraw for coins", () => {
    const ui = lootWithdrawUi({
      kind: "coins",
      title: "55 монет",
      emoji: "🪙",
      coins: "55",
    });
    assert.equal(ui.showWithdraw, false);
  });
});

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

  it("welcome case coins stay within daily range", () => {
    const min = Number(LOOT_WELCOME_CASE_COINS_LOW);
    const max = Number(LOOT_WELCOME_CASE_COINS_HIGH);
    for (const t of LOOT_WELCOME_CASE_TIERS) {
      if (t.reward.kind !== "coins" || !t.reward.coins) continue;
      const v = Number(t.reward.coins);
      assert.ok(v >= min && v <= max, t.id);
    }
  });

  it("club case coins stay within 90–5600", () => {
    const min = Number(LOOT_CASE_COINS_LOW);
    const max = Number(LOOT_CASE_COINS_HIGH);
    for (const t of LOOT_STANDARD_CASE_TIERS) {
      if (t.reward.kind !== "coins" || !t.reward.coins) continue;
      const v = Number(t.reward.coins);
      assert.ok(v >= min && v <= max, t.id);
    }
  });
});

describe("loot economy (house edge)", () => {
  it("paid case returns less than price on average", () => {
    const ev = lootCaseCoinsExpected(LOOT_CASE_STANDARD_ID);
    assert.ok(ev < LOOT_CASE_STANDARD_COST_COINS * 0.68);
  });

  it("wheel returns much less than spin price on average", () => {
    const ev = lootWheelCoinsExpected();
    assert.ok(ev < LOOT_WHEEL_COST_COINS * 0.35);
  });
});

describe("isWelcomeCaseAvailableToday", () => {
  it("resets on next MSK calendar day", () => {
    const opened = new Date("2026-12-03T10:00:00+03:00");
    const sameDay = new Date("2026-12-03T22:00:00+03:00");
    const nextDay = new Date("2026-12-04T01:00:00+03:00");
    assert.equal(isWelcomeCaseAvailableToday(opened, sameDay), false);
    assert.equal(isWelcomeCaseAvailableToday(opened, nextDay), true);
    assert.equal(isWelcomeCaseAvailableToday(null, sameDay), true);
  });
});

describe("buildCaseRouletteSequence", () => {
  it("pins server reward at win index", () => {
    const reward = rollCase(LOOT_CASE_STANDARD_ID, () => 0.2);
    const { items, winIndex } = buildCaseRouletteSequence(
      LOOT_CASE_STANDARD_ID,
      reward,
    );
    assert.ok(winIndex >= LOOT_CASE_ROULETTE_WIN_INDEX_MIN);
    assert.ok(winIndex <= LOOT_CASE_ROULETTE_WIN_INDEX_MAX);
    assert.equal(items[winIndex]?.title, reward.title);
  });
});
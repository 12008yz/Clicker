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
  LOOT_CASE_VOUCHER_IDS,
  LOOT_CASE_WELCOME_ID,
  LOOT_STANDARD_CASE_TIERS,
  LOOT_WELCOME_CASE_COINS_HIGH,
  LOOT_WELCOME_CASE_COINS_LOW,
  LOOT_WHEEL_COST_COINS,
  LOOT_WHEEL_SEGMENTS,
  LOOT_WHEEL_VOUCHER_IDS,
  LOOT_WELCOME_CASE_TIERS,
  lootCaseCoinsExpected,
  lootWheelCoinsExpected,
  pickWeighted,
  rollCase,
  rollLeaderboardPrize,
  LOOT_LEADERBOARD_PRIZE_TIERS,
  rollWheel,
  wheelSegmentIndex,
  isLootRewardWithdrawable,
  lootWithdrawUi,
  lootWinToReward,
  lootVoucherEmoji,
} from "./loot.js";

describe("lootWinToReward", () => {
  it("maps voucher emoji including Premium", () => {
    assert.equal(lootVoucherEmoji("premium_voucher"), "👑");
    const reward = lootWinToReward({
      id: "1",
      rewardKind: "voucher",
      rewardTitle: "Premium 1 мес",
      voucherId: "premium_voucher",
      coinsAwarded: null,
      source: "wheel_spin",
      createdAt: new Date().toISOString(),
    });
    assert.equal(reward.emoji, "👑");
    assert.equal(reward.voucherId, "premium_voucher");
  });
});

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

function voucherIdsInCaseTiers(
  tiers: typeof LOOT_STANDARD_CASE_TIERS,
): Set<string> {
  const ids = new Set<string>();
  for (const t of tiers) {
    if (t.reward.kind === "voucher" && t.reward.voucherId) {
      ids.add(t.reward.voucherId);
    }
  }
  return ids;
}

describe("loot voucher pools", () => {
  it("club case includes every voucher type", () => {
    const ids = voucherIdsInCaseTiers(LOOT_STANDARD_CASE_TIERS);
    for (const id of LOOT_CASE_VOUCHER_IDS) {
      assert.ok(ids.has(id), id);
    }
  });

  it("wheel has Stars, GRAM, Premium only (no gift)", () => {
    const wheelVouchers = LOOT_WHEEL_SEGMENTS.filter(
      (s) => s.kind === "voucher",
    ).map((s) => s.voucherId);
    assert.deepEqual(
      [...new Set(wheelVouchers)].sort(),
      [...LOOT_WHEEL_VOUCHER_IDS].sort(),
    );
    assert.equal(wheelVouchers.includes("gift_voucher"), false);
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

describe("leaderboard prize case", () => {
  it("has no coin drops in any rank pool", () => {
    for (const rank of [1, 2, 3] as const) {
      for (const tier of LOOT_LEADERBOARD_PRIZE_TIERS[rank]) {
        assert.notEqual(tier.reward.kind, "coins");
      }
    }
  });

  it("rolls vouchers only", () => {
    const reward = rollLeaderboardPrize(1, () => 0.5);
    assert.equal(reward.kind, "voucher");
    assert.ok(reward.voucherId);
  });
});
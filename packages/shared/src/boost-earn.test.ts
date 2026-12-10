import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { coinsAttributedToMultBoost } from "./boost-earn.js";

describe("coinsAttributedToMultBoost", () => {
  it("returns half for ×2", () => {
    assert.equal(coinsAttributedToMultBoost(100n, 2), 50n);
  });

  it("returns zero without mult", () => {
    assert.equal(coinsAttributedToMultBoost(100n, 1), 0n);
  });
});
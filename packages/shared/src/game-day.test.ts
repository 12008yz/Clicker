import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { gameDateFromKey, gameDateKey } from "./game-day.js";

describe("gameDateKey", () => {
  it("uses Moscow calendar day", () => {
    const utcNight = new Date("2026-03-01T21:30:00.000Z");
    assert.equal(gameDateKey(utcNight, "Europe/Moscow"), "2026-03-02");
  });
});

describe("gameDateFromKey", () => {
  it("round-trips date storage key", () => {
    const key = "2026-03-02";
    const stored = gameDateFromKey(key);
    assert.equal(stored.toISOString().slice(0, 10), key);
    assert.equal(stored.getUTCHours(), 12);
  });
});
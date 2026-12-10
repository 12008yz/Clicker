import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  monthBoundsForNow,
  weekBoundsForDateKey,
  weekBoundsForNow,
} from "./game-week.js";

describe("weekBoundsForNow", () => {
  it("returns Mon–Sun around a Tuesday in Moscow", () => {
    const tue = new Date("2026-03-03T12:00:00.000Z");
    const bounds = weekBoundsForNow(tue, "Europe/Moscow");
    assert.equal(bounds.weekStart, "2026-03-02");
    assert.equal(bounds.weekEnd, "2026-03-08");
  });

  it("Monday maps to itself", () => {
    const mon = new Date("2026-03-02T12:00:00.000Z");
    const bounds = weekBoundsForNow(mon, "Europe/Moscow");
    assert.equal(bounds.weekStart, "2026-03-02");
    assert.equal(bounds.weekEnd, "2026-03-08");
  });

  it("Sunday closes the same week", () => {
    const sun = new Date("2026-03-08T12:00:00.000Z");
    const bounds = weekBoundsForNow(sun, "Europe/Moscow");
    assert.equal(bounds.weekStart, "2026-03-02");
    assert.equal(bounds.weekEnd, "2026-03-08");
  });
});

describe("monthBoundsForNow", () => {
  it("returns full calendar month in Moscow", () => {
    const bounds = monthBoundsForNow(
      new Date("2026-03-15T12:00:00.000Z"),
      "Europe/Moscow",
    );
    assert.equal(bounds.monthStart, "2026-03-01");
    assert.equal(bounds.monthEnd, "2026-03-31");
  });
});

describe("weekBoundsForDateKey", () => {
  it("snaps a Wednesday to Mon–Sun", () => {
    const bounds = weekBoundsForDateKey("2026-03-04");
    assert.equal(bounds.weekStart, "2026-03-02");
    assert.equal(bounds.weekEnd, "2026-03-08");
  });
});
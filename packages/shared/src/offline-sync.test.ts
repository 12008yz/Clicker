import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  OFFLINE_IDLE_MS,
  offlinePctActive,
  offlineSyncSeconds,
} from "./offline-sync.js";
import {
  OFFLINE_CAP_MS,
  OFFLINE_PCT_DEFAULT,
  settleClickEarn,
} from "./game.js";

describe("offlineSyncSeconds", () => {
  it("начисляет полное окно после ухода из игры", () => {
    const now = Date.parse("2026-01-01T12:30:00Z");
    const last = Date.parse("2026-01-01T12:00:00Z");
    const sec = offlineSyncSeconds({
      nowMs: now,
      lastSyncMs: last,
      lastActiveMs: last,
    });
    assert.equal(sec, 30 * 60);
  });

  it("не блокирует офлайн при heartbeat, если не было кликов", () => {
    const lastClick = Date.parse("2026-01-01T12:00:00Z");
    const lastSync = Date.parse("2026-01-01T12:29:40Z");
    const now = Date.parse("2026-01-01T12:30:00Z");
    const sec = offlineSyncSeconds({
      nowMs: now,
      lastSyncMs: lastSync,
      lastActiveMs: lastClick,
    });
    assert.equal(sec, 20);
    const idleMs = now - lastClick;
    assert.ok(idleMs >= OFFLINE_IDLE_MS);
  });

  it("не начисляет офлайн сразу после клика", () => {
    const t = Date.parse("2026-01-01T12:00:00Z");
    const sec = offlineSyncSeconds({
      nowMs: t + 30_000,
      lastSyncMs: t,
      lastActiveMs: t + 25_000,
    });
    assert.equal(sec, 0);
  });

  it("режет окно OFFLINE_CAP_MS", () => {
    const last = Date.parse("2026-01-01T00:00:00Z");
    const now = last + OFFLINE_CAP_MS + 2 * 60 * 60 * 1000;
    const sec = offlineSyncSeconds({
      nowMs: now,
      lastSyncMs: last,
      lastActiveMs: last,
    });
    assert.equal(sec, Math.floor(OFFLINE_CAP_MS / 1000));
  });
});

describe("offlinePctActive", () => {
  it("даёт 100% при offline_full и базовый pct без него", () => {
    assert.equal(offlinePctActive(true), 1);
    assert.equal(offlinePctActive(false), OFFLINE_PCT_DEFAULT);
  });

  it("offline_full даёт больше монет за то же время", () => {
    const level = 5;
    const seconds = 1800;
    const base = settleClickEarn(level, seconds, offlinePctActive(false), 0).coins;
    const full = settleClickEarn(level, seconds, offlinePctActive(true), 0).coins;
    assert.ok(full > base);
    assert.ok(full >= base * 20n);
  });
});
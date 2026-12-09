import type { ActiveBoost, GameProfile } from "@tapforge/shared";

export function toGameProfile(row: {
  coins: bigint;
  earnRemainderMilli: number;
  diamonds: bigint;
  level: number;
  xp: bigint;
  energy: number;
  energyMax: number;
  lastActiveAt: Date | null;
  lastSyncAt: Date | null;
}): GameProfile {
  return {
    coins: row.coins.toString(),
    earnRemainderMilli: row.earnRemainderMilli,
    diamonds: row.diamonds.toString(),
    level: row.level,
    xp: row.xp.toString(),
    energy: row.energy,
    energyMax: row.energyMax,
    lastActiveAt: row.lastActiveAt?.toISOString() ?? null,
    lastSyncAt: row.lastSyncAt?.toISOString() ?? null,
  };
}

export function toBoostDto(row: { sku: string; expiresAt: Date }): ActiveBoost {
  return { sku: row.sku, expiresAt: row.expiresAt.toISOString() };
}
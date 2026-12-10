import type { ActiveBoost, EnergyBoostMods, GameProfile } from "@tapforge/shared";
import { effectiveEnergyMax } from "@tapforge/shared";

export function toGameProfile(
  row: {
    coins: bigint;
    earnRemainderMilli: number;
    diamonds: bigint;
    level: number;
    xp: bigint;
    energy: number;
    energyMax: number;
    lastActiveAt: Date | null;
    lastSyncAt: Date | null;
  },
  opts?: { energyMods?: EnergyBoostMods },
): GameProfile {
  const energyMods = opts?.energyMods;
  return {
    coins: row.coins.toString(),
    earnRemainderMilli: row.earnRemainderMilli,
    diamonds: row.diamonds.toString(),
    level: row.level,
    xp: row.xp.toString(),
    energy: energyMods
      ? Math.min(row.energy, effectiveEnergyMax(row.energyMax, energyMods))
      : row.energy,
    energyMax: energyMods
      ? effectiveEnergyMax(row.energyMax, energyMods)
      : row.energyMax,
    lastActiveAt: row.lastActiveAt?.toISOString() ?? null,
    lastSyncAt: row.lastSyncAt?.toISOString() ?? null,
  };
}

export function toBoostDto(row: {
  sku: string;
  expiresAt: Date;
  coinsEarned?: bigint;
}): ActiveBoost {
  return {
    sku: row.sku,
    expiresAt: row.expiresAt.toISOString(),
    coinsEarned: (row.coinsEarned ?? 0n).toString(),
  };
}
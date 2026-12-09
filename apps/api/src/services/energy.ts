import { ENERGY_REGEN_MS } from "@tapforge/shared";

export function regenEnergy(
  energy: number,
  energyMax: number,
  lastEnergyAt: Date | null,
  now: Date,
  regenMs: number = ENERGY_REGEN_MS,
): { energy: number; lastEnergyAt: Date } {
  const stepMs = Math.max(1000, Math.floor(regenMs));
  const base = lastEnergyAt ?? now;
  const elapsed = Math.max(0, now.getTime() - base.getTime());
  const gained = Math.floor(elapsed / stepMs);
  if (gained <= 0) {
    return { energy, lastEnergyAt: lastEnergyAt ?? now };
  }
  return {
    energy: Math.min(energyMax, energy + gained),
    lastEnergyAt: new Date(base.getTime() + gained * stepMs),
  };
}
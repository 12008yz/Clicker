import { ENERGY_REGEN_MS } from "@tapforge/shared";

export function regenEnergy(
  energy: number,
  energyMax: number,
  lastEnergyAt: Date | null,
  now: Date,
): { energy: number; lastEnergyAt: Date } {
  const base = lastEnergyAt ?? now;
  const elapsed = Math.max(0, now.getTime() - base.getTime());
  const gained = Math.floor(elapsed / ENERGY_REGEN_MS);
  if (gained <= 0) {
    return { energy, lastEnergyAt: lastEnergyAt ?? now };
  }
  return {
    energy: Math.min(energyMax, energy + gained),
    lastEnergyAt: new Date(base.getTime() + gained * ENERGY_REGEN_MS),
  };
}
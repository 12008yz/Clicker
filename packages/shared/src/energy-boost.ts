import { ENERGY_REGEN_MS } from "./game.js";
import type { CoinBoostRow } from "./game.js";

export const SKU_ENERGY_REGEN_X3_2H = "energy_regen_x3_2h";
export const SKU_ENERGY_CAP_X2_2H = "energy_cap_x2_2h";

/** Бонус к текущей энергии при каждой покупке/продлении «Двойной запас». */
export const ENERGY_CAP_BOOST_PURCHASE_BONUS = 500;

export type EnergyBoostMods = {
  regenMult: number;
  maxMult: number;
};

const DEFAULT_MODS: EnergyBoostMods = { regenMult: 1, maxMult: 1 };

export function energyBoostMods(
  boosts: readonly CoinBoostRow[],
  nowMs = Date.now(),
): EnergyBoostMods {
  let regenMult = 1;
  let maxMult = 1;
  for (const b of boosts) {
    if (Date.parse(b.expiresAt) <= nowMs) continue;
    if (b.sku === SKU_ENERGY_REGEN_X3_2H) regenMult = 3;
    if (b.sku === SKU_ENERGY_CAP_X2_2H) maxMult = 2;
  }
  return { regenMult, maxMult };
}

export function effectiveEnergyMax(
  baseMax: number,
  mods: EnergyBoostMods = DEFAULT_MODS,
): number {
  const base = Math.max(1, Math.floor(baseMax));
  const mult = Math.max(1, mods.maxMult);
  return Math.max(1, Math.floor(base * mult));
}

export function effectiveEnergyRegenMs(
  baseMs: number = ENERGY_REGEN_MS,
  mods: EnergyBoostMods = DEFAULT_MODS,
): number {
  const mult = Math.max(1, mods.regenMult);
  return Math.max(1000, Math.floor(baseMs / mult));
}

/** Секунд до следующей единице энергии (для подсказок в UI). */
export function secondsPerEnergyUnit(mods: EnergyBoostMods): number {
  return effectiveEnergyRegenMs(ENERGY_REGEN_MS, mods) / 1000;
}

/** После покупки буста запаса: +bonus, не выше effective cap. */
export function energyAfterCapBoostPurchase(
  currentEnergy: number,
  baseEnergyMax: number,
  mods: EnergyBoostMods,
  bonus: number = ENERGY_CAP_BOOST_PURCHASE_BONUS,
): number {
  const cap = effectiveEnergyMax(baseEnergyMax, mods);
  const next = Math.floor(currentEnergy) + Math.max(0, Math.floor(bonus));
  return Math.min(cap, Math.max(0, next));
}
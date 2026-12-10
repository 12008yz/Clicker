import { ENERGY_PER_TAP, settleClickEarn } from "./game.js";
import { regenEnergy } from "./energy-regen.js";

/** Каждую секунду простоя — реген, затем один «тап» если хватает энергии (полная ставка, без комбо). */
export function simulateOfflineEnergyFarm(input: {
  level: number;
  coinFactor: number;
  remainderMilli: number;
  offlineSeconds: number;
  startEnergy: number;
  startLastEnergyAt: Date | null;
  windowStartMs: number;
  energyCap: number;
  regenMs: number;
  energyPerTap?: number;
}): {
  coins: bigint;
  remainderMilli: number;
  energy: number;
  lastEnergyAt: Date;
  tapsSimulated: number;
} {
  const perTap = input.energyPerTap ?? ENERGY_PER_TAP;
  let energy = Math.max(0, Math.floor(input.startEnergy));
  let lastEnergyAt = input.startLastEnergyAt;
  let taps = 0;
  const seconds = Math.max(0, Math.floor(input.offlineSeconds));

  for (let s = 0; s < seconds; s++) {
    const tickAt = new Date(input.windowStartMs + (s + 1) * 1000);
    const regen = regenEnergy(
      energy,
      input.energyCap,
      lastEnergyAt,
      tickAt,
      input.regenMs,
    );
    energy = regen.energy;
    lastEnergyAt = regen.lastEnergyAt;
    if (energy >= perTap) {
      energy -= perTap;
      taps += 1;
    }
  }

  const settled = settleClickEarn(
    input.level,
    taps,
    input.coinFactor,
    input.remainderMilli,
  );

  return {
    coins: settled.coins,
    remainderMilli: settled.remainderMilli,
    energy,
    lastEnergyAt: lastEnergyAt ?? new Date(input.windowStartMs),
    tapsSimulated: taps,
  };
}
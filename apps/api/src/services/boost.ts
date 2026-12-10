import type { Prisma } from "@prisma/client";
import {
  SKU_AUTOCLICK_2H,
  SKU_MULT_X2_1H,
  SKU_OFFLINE_FULL_8H,
  SKU_OFFLINE_ENERGY_8H,
  SKU_ENERGY_CAP_X2_2H,
  ENERGY_REGEN_MS,
  effectiveEnergyMax,
  effectiveEnergyRegenMs,
  energyAfterCapBoostPurchase,
  energyBoostMods,
  type EnergyBoostMods,
  type GameProfile,
} from "@tapforge/shared";
import { prisma } from "../lib/prisma.js";
import { toBoostDto, toGameProfile } from "./profile-map.js";
import { regenEnergy } from "./energy.js";

type Db = Prisma.TransactionClient | typeof prisma;

export async function getActiveBoosts(userId: string) {
  const now = new Date();
  const rows = await prisma.userBoost.findMany({
    where: { userId, expiresAt: { gt: now } },
    orderBy: { expiresAt: "asc" },
  });
  return rows.map(toBoostDto);
}

async function hasActiveSku(
  userId: string,
  sku: string,
  db: Db = prisma,
): Promise<boolean> {
  const now = new Date();
  const row = await db.userBoost.findFirst({
    where: { userId, sku, expiresAt: { gt: now } },
  });
  return Boolean(row);
}

export async function hasActiveMultX2(
  userId: string,
  db: Db = prisma,
): Promise<boolean> {
  return hasActiveSku(userId, SKU_MULT_X2_1H, db);
}

export async function hasActiveOfflineFull(
  userId: string,
  db: Db = prisma,
): Promise<boolean> {
  return hasActiveSku(userId, SKU_OFFLINE_FULL_8H, db);
}

export async function hasActiveOfflineEnergyFarm(
  userId: string,
  db: Db = prisma,
): Promise<boolean> {
  return hasActiveSku(userId, SKU_OFFLINE_ENERGY_8H, db);
}

export async function coinMultFromBoosts(
  userId: string,
  db: Db = prisma,
): Promise<number> {
  return (await hasActiveMultX2(userId, db)) ? 2 : 1;
}

export async function hasActiveAutoclick(
  userId: string,
  db: Db = prisma,
): Promise<boolean> {
  const now = new Date();
  const row = await db.userBoost.findFirst({
    where: { userId, sku: SKU_AUTOCLICK_2H, expiresAt: { gt: now } },
    orderBy: { expiresAt: "desc" },
  });
  return Boolean(row);
}

export async function loadEnergyBoostMods(
  userId: string,
  db: Db = prisma,
): Promise<EnergyBoostMods> {
  const now = new Date();
  const rows = await db.userBoost.findMany({
    where: { userId, expiresAt: { gt: now } },
  });
  return energyBoostMods(rows.map(toBoostDto));
}

type ProfileEnergyRow = Parameters<typeof toGameProfile>[0];

export async function toGameProfileForUser(
  userId: string,
  row: ProfileEnergyRow,
  db: Db = prisma,
): Promise<GameProfile> {
  const mods = await loadEnergyBoostMods(userId, db);
  return toGameProfile(row, { energyMods: mods });
}

export function applyEnergyRegen(
  profile: {
    energy: number;
    energyMax: number;
    lastEnergyAt: Date | null;
  },
  now: Date,
  mods: EnergyBoostMods,
) {
  const cap = effectiveEnergyMax(profile.energyMax, mods);
  const regenMs = effectiveEnergyRegenMs(ENERGY_REGEN_MS, mods);
  const energy = Math.min(profile.energy, cap);
  return regenEnergy(energy, cap, profile.lastEnergyAt, now, regenMs);
}

async function grantEnergyCapPurchaseBonus(
  userId: string,
  db: Db,
): Promise<void> {
  const profile = await db.profile.findUnique({ where: { userId } });
  if (!profile) return;
  const now = new Date();
  const mods = await loadEnergyBoostMods(userId, db);
  const regen = applyEnergyRegen(profile, now, mods);
  const energy = energyAfterCapBoostPurchase(
    regen.energy,
    profile.energyMax,
    mods,
  );
  await db.profile.update({
    where: { userId },
    data: {
      energy,
      lastEnergyAt: regen.lastEnergyAt,
    },
  });
}

export async function grantBoost(
  userId: string,
  sku: string,
  durationSec: number,
  db: Db = prisma,
): Promise<void> {
  const now = new Date();
  const existing = await db.userBoost.findFirst({
    where: { userId, sku, expiresAt: { gt: now } },
    orderBy: { expiresAt: "desc" },
  });
  const base = existing && existing.expiresAt > now ? existing.expiresAt : now;
  const expiresAt = new Date(base.getTime() + durationSec * 1000);

  if (existing) {
    await db.userBoost.update({
      where: { id: existing.id },
      data: { expiresAt },
    });
  } else {
    await db.userBoost.create({
      data: { userId, sku, expiresAt },
    });
  }

  if (sku === SKU_ENERGY_CAP_X2_2H) {
    await grantEnergyCapPurchaseBonus(userId, db);
  }
}
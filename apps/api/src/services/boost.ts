import type { Prisma } from "@prisma/client";
import { SKU_AUTOCLICK_2H } from "@tapforge/shared";
import { prisma } from "../lib/prisma.js";
import { toBoostDto } from "./profile-map.js";

type Db = Prisma.TransactionClient | typeof prisma;

export async function getActiveBoosts(userId: string) {
  const now = new Date();
  const rows = await prisma.userBoost.findMany({
    where: { userId, expiresAt: { gt: now } },
    orderBy: { expiresAt: "asc" },
  });
  return rows.map(toBoostDto);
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
    return;
  }

  await db.userBoost.create({
    data: { userId, sku, expiresAt },
  });
}
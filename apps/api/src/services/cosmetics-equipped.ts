import type { EquippedCosmeticView } from "@tapforge/shared";
import { prisma } from "../lib/prisma.js";

export async function equippedCosmeticsByUserIds(
  userIds: string[],
): Promise<Map<string, EquippedCosmeticView[]>> {
  const unique = [...new Set(userIds)];
  const map = new Map<string, EquippedCosmeticView[]>();
  if (unique.length === 0) return map;

  const rows = await prisma.userCosmetic.findMany({
    where: { userId: { in: unique }, equipped: true },
    include: { cosmetic: true },
  });

  for (const row of rows) {
    const list = map.get(row.userId) ?? [];
    list.push({
      id: row.cosmetic.id,
      title: row.cosmetic.title,
      kind: row.cosmetic.kind,
    });
    map.set(row.userId, list);
  }

  return map;
}
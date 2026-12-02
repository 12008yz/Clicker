import { prisma } from "../lib/prisma.js";

export async function setCosmeticEquipped(
  userId: string,
  cosmeticId: string,
  equipped: boolean,
): Promise<{ cosmeticId: string; equipped: boolean } | { error: string }> {
  const owned = await prisma.userCosmetic.findUnique({
    where: { userId_cosmeticId: { userId, cosmeticId } },
  });
  if (!owned) return { error: "not_owned" };

  const cosmetic = await prisma.cosmetic.findUnique({ where: { id: cosmeticId } });
  if (!cosmetic) return { error: "unknown_cosmetic" };

  if (equipped) {
    await prisma.$transaction([
      prisma.userCosmetic.updateMany({
        where: { userId, cosmetic: { kind: cosmetic.kind } },
        data: { equipped: false },
      }),
      prisma.userCosmetic.update({
        where: { userId_cosmeticId: { userId, cosmeticId } },
        data: { equipped: true },
      }),
    ]);
  } else {
    await prisma.userCosmetic.update({
      where: { userId_cosmeticId: { userId, cosmeticId } },
      data: { equipped: false },
    });
  }

  return { cosmeticId, equipped };
}
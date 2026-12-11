import { prisma } from "../lib/prisma.js";

const COSMETIC_SEED = [
  {
    id: "frame_bronze",
    title: "Рамка: Бронза",
    description: "За серию 3 дня",
    kind: "frame",
  },
  {
    id: "frame_silver",
    title: "Рамка: Серебро",
    description: "За серию 14 дней",
    kind: "frame",
  },
  {
    id: "title_apprentice",
    title: "Титул: Подмастерье",
    description: "За серию 7 дней",
    kind: "title",
  },
  {
    id: "title_master",
    title: "Титул: Мастер",
    description: "За серию 30 дней",
    kind: "title",
  },
  {
    id: "frame_referral",
    title: "Рамка: Союзник",
    description: "За друга с серией 3 дня",
    kind: "frame",
  },
  {
    id: "frame_season_gold",
    title: "Рамка: Золото сезона",
    description: "Премиум-награда сезона",
    kind: "frame",
  },
  {
    id: "frame_weekly_vault",
    title: "Рамка: Сейф недели",
    description: "За открытие сундука недели",
    kind: "frame",
  },
  {
    id: "frame_gold",
    title: "Рамка: VIP золото",
    description: "За серию 60 дней",
    kind: "frame",
  },
  {
    id: "title_season_champion",
    title: "Титул: Чемпион сезона",
    description: "Премиум-награда сезона",
    kind: "title",
  },
] as const;

let cosmeticsSeedDone = false;

export async function ensureCosmeticsSeeded(): Promise<void> {
  if (cosmeticsSeedDone) return;
  for (const row of COSMETIC_SEED) {
    await prisma.cosmetic.upsert({
      where: { id: row.id },
      create: row,
      update: { title: row.title, description: row.description, kind: row.kind },
    });
  }
  cosmeticsSeedDone = true;
}
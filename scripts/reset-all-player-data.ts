/**
 * Полный сброс игроков: как первый вход для всех.
 * Удаляются users (CASCADE → профиль, лут, квесты, покупки, кланы-участники…).
 * Остаются: boost_catalog, cosmetics, game_config, seasons (определения).
 *
 * Локально:
 *   pnpm db:reset-players -- --dry-run
 *   pnpm db:reset-players
 *   FORCE=1 pnpm db:reset-players
 *
 * VPS (из /opt/tapforge):
 *   bash scripts/reset-all-player-data.sh --dry-run
 *   bash scripts/reset-all-player-data.sh
 */
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const DRY =
  process.argv.includes("--dry-run") || process.argv.includes("-n");
const FORCE = process.env.FORCE === "1";

async function printCounts() {
  const [
    users,
    profiles,
    lootWins,
    purchases,
    referrals,
    clans,
    clanMembers,
    weekly,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.profile.count(),
    prisma.lootWin.count(),
    prisma.purchase.count(),
    prisma.referral.count(),
    prisma.clan.count(),
    prisma.clanMember.count(),
    prisma.weeklyActivity.count(),
  ]);
  console.log("Сейчас в БД:");
  console.log(`  users:            ${users}`);
  console.log(`  profiles:         ${profiles}`);
  console.log(`  loot_wins:        ${lootWins}`);
  console.log(`  purchases:        ${purchases}`);
  console.log(`  referrals:        ${referrals}`);
  console.log(`  clans:            ${clans}`);
  console.log(`  clan_members:     ${clanMembers}`);
  console.log(`  weekly_activity:  ${weekly}`);
  console.log();
  console.log(
    "Не трогаем: boost_catalog, cosmetics, game_config, seasons (каталог сезона).",
  );
}

async function confirm(): Promise<boolean> {
  if (FORCE) return true;
  const rl = createInterface({ input, output });
  const ans = await rl.question(
    "Удалить ВСЕХ пользователей и весь прогресс? Это необратимо. [y/N] ",
  );
  await rl.close();
  const a = ans.trim().toLowerCase();
  return a === "y" || a === "yes" || a === "д" || a === "да";
}

async function resetRedis(): Promise<void> {
  const url = process.env.REDIS_URL?.trim();
  if (!url) {
    console.log("REDIS_URL не задан — пропускаю очистку Redis.");
    return;
  }
  try {
    const { default: Redis } = await import("ioredis");
    const redis = new Redis(url, { maxRetriesPerRequest: 1, connectTimeout: 3000 });
    await redis.flushdb();
    await redis.quit();
    console.log("Redis: FLUSHDB выполнен (лимиты кликов и кеши сброшены).");
  } catch (e) {
    console.warn(
      "Redis не очищен (не критично):",
      e instanceof Error ? e.message : e,
    );
  }
}

async function main() {
  if (!process.env.DATABASE_URL?.trim()) {
    console.error("Нужен DATABASE_URL в .env");
    process.exit(1);
  }

  console.log("=== TapForge: полный сброс игроков ===\n");
  await printCounts();

  if (DRY) {
    console.log("\nDry-run: TRUNCATE не выполнялся.");
    return;
  }

  if (!(await confirm())) {
    console.log("Отменено.");
    return;
  }

  console.log("\nУдаляю данные…");
  await prisma.$transaction([
    prisma.$executeRawUnsafe(`TRUNCATE TABLE "users" CASCADE`),
    prisma.$executeRawUnsafe(`TRUNCATE TABLE "clans" CASCADE`),
  ]);

  await resetRedis();

  console.log("\nПосле сброса:");
  await printCounts();
  console.log(
    "\nГотово. Игроки заходят снова — создаётся новый аккаунт (новый user id).",
  );
  console.log(
    "Перезапуск API не обязателен; при старте API пересоздаст кланы из сида при необходимости.",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
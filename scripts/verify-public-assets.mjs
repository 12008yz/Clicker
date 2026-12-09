/**
 * Проверяет, что все файлы из манифеста прелоада лежат в apps/web/public.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "apps/web/public");

const STATIC = [
  "icons/tapforge-gold-coin.png",
  "forge-hero.jpg",
  "promo/case-welcome.png",
  "promo/case-premium-nobg.png",
  "cosmetics/frame-bronze.webp",
  "cosmetics/frame-silver.webp",
  "cosmetics/frame-referral.webp",
  "cosmetics/frame-season-gold.webp",
  "cosmetics/frame-weekly-vault.webp",
  "cosmetics/frame-gold.webp",
  "cosmetics/weekly-chest-hero.webp",
  "cosmetics/badge-streak-7.webp",
];

const showcase = [
  "promo/banner-stars.jpg",
  "promo/case-premium.png",
  "promo/banner-gifts.jpg",
  "promo/banner-gram.jpg",
];

const all = [...STATIC, ...showcase];
const missing = all.filter((rel) => !fs.existsSync(path.join(publicDir, rel)));

if (missing.length > 0) {
  console.error("Missing public assets:\n", missing.map((m) => `  - ${m}`).join("\n"));
  process.exit(1);
}

console.log(`OK: ${all.length} preload assets present in public/`);
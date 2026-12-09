import { publicUrl } from "./publicUrl";

/** Файлы в `public/` — единый источник для UI и сплэша */
const FRAME_PATHS = {
  frame_bronze: "cosmetics/frame-bronze.webp",
  frame_silver: "cosmetics/frame-silver.webp",
  frame_referral: "cosmetics/frame-referral.webp",
  frame_season_gold: "cosmetics/frame-season-gold.webp",
  frame_weekly_vault: "cosmetics/frame-weekly-vault.webp",
  frame_gold: "cosmetics/frame-gold.webp",
} as const;

const BADGE_PATHS = {
  badge_streak_7: "cosmetics/badge-streak-7.webp",
} as const;

export const WEEKLY_CHEST_HERO_PATH = "cosmetics/weekly-chest-hero.webp";

function urlFor(path: string): string {
  return publicUrl(path);
}

/** Cosmetic id → compressed WebP overlay for avatar ring */
export const COSMETIC_FRAME_ASSETS: Record<
  keyof typeof FRAME_PATHS,
  string
> = Object.fromEntries(
  Object.entries(FRAME_PATHS).map(([id, path]) => [id, urlFor(path)]),
) as Record<keyof typeof FRAME_PATHS, string>;

export const COSMETIC_BADGE_ASSETS: Record<
  keyof typeof BADGE_PATHS,
  string
> = Object.fromEntries(
  Object.entries(BADGE_PATHS).map(([id, path]) => [id, urlFor(path)]),
) as Record<keyof typeof BADGE_PATHS, string>;

export const WEEKLY_CHEST_HERO_ASSET = urlFor(WEEKLY_CHEST_HERO_PATH);

/** Все косметические картинки для прелоада на сплэше */
export function cosmeticPublicPreloadPaths(): readonly string[] {
  const paths = new Set<string>([
    ...Object.values(FRAME_PATHS),
    ...Object.values(BADGE_PATHS),
    WEEKLY_CHEST_HERO_PATH,
  ]);
  return [...paths];
}

export function cosmeticFrameAssetUrl(
  cosmeticId: string | null | undefined,
): string | null {
  if (!cosmeticId) return null;
  return (
    (COSMETIC_FRAME_ASSETS as Record<string, string>)[cosmeticId] ?? null
  );
}

export function cosmeticPreviewAssetUrl(cosmeticId: string): string | null {
  return (
    cosmeticFrameAssetUrl(cosmeticId) ??
    (COSMETIC_BADGE_ASSETS as Record<string, string>)[cosmeticId] ??
    null
  );
}
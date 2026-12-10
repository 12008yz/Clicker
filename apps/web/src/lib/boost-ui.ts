import type { ShopItem } from "@tapforge/shared";
import {
  SKU_AUTOCLICK_2H,
  SKU_ENERGY_CAP_X2_2H,
  SKU_ENERGY_REGEN_X3_2H,
  SKU_MULT_X2_1H,
  SKU_OFFLINE_FULL_8H,
} from "@tapforge/shared";

/** Длительности SKU — для HUD, когда каталог ещё не подгружен. */
export const BOOST_DURATION_SEC: Record<string, number> = {
  [SKU_AUTOCLICK_2H]: 2 * 60 * 60,
  [SKU_MULT_X2_1H]: 60 * 60,
  [SKU_OFFLINE_FULL_8H]: 8 * 60 * 60,
  [SKU_ENERGY_REGEN_X3_2H]: 2 * 60 * 60,
  [SKU_ENERGY_CAP_X2_2H]: 2 * 60 * 60,
};

/** Простое объяснение для детей — экран превью перед покупкой. */
export function boostKidDescription(sku: string): string {
  switch (sku) {
    case SKU_AUTOCLICK_2H:
      return "Игра сама нажимает за тебя! Каждую секунду приходит золото — можно отдохнуть палец.";
    case SKU_MULT_X2_1H:
      return "Всё золото за тапы и награды становится в два раза больше. Суперсила на время!";
    case SKU_OFFLINE_FULL_8H:
      return "Пока ты не в игре, копится столько же золота, словно ты играешь. Не теряешь время!";
    case SKU_ENERGY_REGEN_X3_2H:
      return "Энергия заряжается в три раза быстрее. Можно тапать чаще и дольше подряд.";
    case SKU_ENERGY_CAP_X2_2H:
      return "Запас энергии в два раза больше. Дольше играешь, прежде чем устанешь.";
    default:
      return "Особая помощь в игре на ограниченное время.";
  }
}

export function boostEffectHeadline(sku: string): string {
  switch (sku) {
    case SKU_AUTOCLICK_2H:
      return "+1 / сек · 2 ч";
    case SKU_MULT_X2_1H:
      return "×2 на всё · 1 ч";
    case SKU_OFFLINE_FULL_8H:
      return "100% офлайн · 8 ч";
    case SKU_ENERGY_REGEN_X3_2H:
      return "×3 реген · 2 ч";
    case SKU_ENERGY_CAP_X2_2H:
      return "×2 лимит · 2 ч";
    default:
      return "Буст";
  }
}

/** Короткое имя для карточки (без дубля title с API). */
export function boostShortTitle(sku: string): string {
  switch (sku) {
    case SKU_AUTOCLICK_2H:
      return "Автоклик";
    case SKU_MULT_X2_1H:
      return "Усилитель ×2";
    case SKU_OFFLINE_FULL_8H:
      return "Полный офлайн";
    case SKU_ENERGY_REGEN_X3_2H:
      return "Быстрый заряд";
    case SKU_ENERGY_CAP_X2_2H:
      return "Двойной запас";
    default:
      return "Усиление";
  }
}

export function boostChipLabel(sku: string): string {
  switch (sku) {
    case SKU_AUTOCLICK_2H:
      return "Авто";
    case SKU_MULT_X2_1H:
      return "×2";
    case SKU_OFFLINE_FULL_8H:
      return "Офлайн";
    case SKU_ENERGY_REGEN_X3_2H:
      return "×3 Эн";
    case SKU_ENERGY_CAP_X2_2H:
      return "×2 Макс";
    default:
      return "Буст";
  }
}

export function formatBoostRemaining(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatDurationShort(durationSec: number): string {
  const h = Math.floor(durationSec / 3600);
  const m = Math.floor((durationSec % 3600) / 60);
  if (h >= 1 && m === 0) return `${h} ч`;
  if (h >= 1) return `${h} ч ${m} м`;
  return `${m} м`;
}

export type ActiveBoostView = {
  sku: string;
  remainingSec: number;
  pct: number;
  title: string;
};

export function mapActiveBoosts(
  boosts: { sku: string; expiresAt: string }[],
  catalog: Map<string, ShopItem>,
  nowMs: number,
): ActiveBoostView[] {
  return boosts
    .map((b) => {
      const meta = catalog.get(b.sku);
      const remainingSec = Math.max(
        0,
        Math.floor((new Date(b.expiresAt).getTime() - nowMs) / 1000),
      );
      const totalSec =
        meta?.durationSec ?? BOOST_DURATION_SEC[b.sku] ?? remainingSec;
      const pct =
        totalSec > 0 ? Math.min(100, (remainingSec / totalSec) * 100) : 0;
      return {
        sku: b.sku,
        remainingSec,
        pct,
        title: meta?.title ?? b.sku,
      };
    })
    .filter((b) => b.remainingSec > 0);
}
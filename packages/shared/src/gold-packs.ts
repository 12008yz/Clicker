import type { LootVoucherId } from "./loot.js";
import {
  LOOT_CASE_STANDARD_COST_COINS,
  LOOT_STANDARD_CASE_TIERS,
  LOOT_WHEEL_COST_COINS,
  LOOT_WHEEL_SEGMENTS,
} from "./loot.js";

/** SKU префикс пакетов золота за Telegram Stars. */
export const GOLD_PACK_SKU_PREFIX = "gold_pack_";

export function isGoldPackSku(sku: string): boolean {
  return sku.startsWith(GOLD_PACK_SKU_PREFIX);
}

export type GoldPackSeed = {
  sku: string;
  starsPrice: number;
  coinsGrant: string;
  title: string;
  description: string;
};

/**
 * Резерв на выплату ваучера (подарок / Stars / GRAM), в Stars — для расчёта курса.
 * Подстрой под реальную себестоимость выдачи.
 */
export const VOUCHER_LIABILITY_STARS: Record<LootVoucherId, number> = {
  stars_voucher: 20,
  gift_voucher: 45,
  gram_voucher: 65,
  premium_voucher: 280,
  nft_voucher: 95,
};

/** Доля купленного золота, уходящая в колесо (остальное — кейсы). */
export const GOLD_SPEND_WHEEL_SHARE = 0.55;

/** Доля Stars, остающаяся оператору после комиссии площадки (ориентир). */
export const OPERATOR_STARS_NET_FRACTION = 0.65;

/** Целевая маржа поверх ожидаемого резерва на ваучеры. */
export const OPERATOR_MARGIN_TARGET = 0.28;

/** Вероятности дропа: колесо EV монет ~65 при цене 300; кейс ~494 при 790; ваучеры см. loot.ts. */
export function lootWheelVoucherLiabilityStarsPerSpin(): number {
  const total = LOOT_WHEEL_SEGMENTS.reduce((s, x) => s + x.weight, 0);
  let ev = 0;
  for (const seg of LOOT_WHEEL_SEGMENTS) {
    if (seg.kind === "voucher" && seg.voucherId) {
      ev +=
        (seg.weight / total) * VOUCHER_LIABILITY_STARS[seg.voucherId];
    }
  }
  return ev;
}

export function lootStandardCaseVoucherLiabilityStarsPerOpen(): number {
  const total = LOOT_STANDARD_CASE_TIERS.reduce((s, t) => s + t.weight, 0);
  let ev = 0;
  for (const tier of LOOT_STANDARD_CASE_TIERS) {
    const r = tier.reward;
    if (r.kind === "voucher" && r.voucherId) {
      ev += (tier.weight / total) * VOUCHER_LIABILITY_STARS[r.voucherId];
    }
  }
  return ev;
}

/** Ожидаемый резерв на ваучеры (Stars) на 1 потраченное золото в лавке. */
export function expectedVoucherLiabilityStarsPerGoldSpent(
  wheelShare = GOLD_SPEND_WHEEL_SHARE,
): number {
  const perGoldWheel =
    lootWheelVoucherLiabilityStarsPerSpin() / LOOT_WHEEL_COST_COINS;
  const perGoldCase =
    lootStandardCaseVoucherLiabilityStarsPerOpen() /
    LOOT_CASE_STANDARD_COST_COINS;
  return wheelShare * perGoldWheel + (1 - wheelShare) * perGoldCase;
}

/** Верхняя граница золота за 1 Star, чтобы остаться в плюсе (ваучеры + маржа). */
export function maxGoldPerStarForOperatorMargin(): number {
  const liabilityPerGold = expectedVoucherLiabilityStarsPerGoldSpent();
  if (liabilityPerGold <= 0) return 999_999;
  return (
    OPERATOR_STARS_NET_FRACTION /
    (liabilityPerGold * (1 + OPERATOR_MARGIN_TARGET))
  );
}

export function isGoldPackOperatorProfitable(pack: GoldPackSeed): boolean {
  const grant = Number(pack.coinsGrant);
  if (!Number.isFinite(grant) || pack.starsPrice <= 0) return false;
  const liability =
    grant * expectedVoucherLiabilityStarsPerGoldSpent();
  const revenue = pack.starsPrice * OPERATOR_STARS_NET_FRACTION;
  return revenue >= liability * (1 + OPERATOR_MARGIN_TARGET);
}

/**
 * Курс пополнения: ≤ maxGoldPerStarForOperatorMargin(), лёгкий бонус за объём.
 */
export const GOLD_PACK_COINS_PER_STAR_MIN = 125;
export const GOLD_PACK_COINS_PER_STAR_MAX = 155;

/** Каталог пополнения (зеркало seed на API). */
export const GOLD_PACK_CATALOG: GoldPackSeed[] = [
  {
    sku: "gold_pack_10k",
    starsPrice: 12,
    coinsGrant: "1560",
    title: "1 560 золота",
    description:
      "Старт: ~5 спинов колеса. Курс с учётом шанса подарков (см. лавку).",
  },
  {
    sku: "gold_pack_50k",
    starsPrice: 45,
    coinsGrant: "6300",
    title: "6 300 золота",
    description: "~21 спин колеса. Чуть выгоднее базового курса.",
  },
  {
    sku: "gold_pack_150k",
    starsPrice: 120,
    coinsGrant: "18000",
    title: "18 000 золота",
    description: "~60 спинов колеса. Для активной лавки.",
  },
  {
    sku: "gold_pack_500k",
    starsPrice: 500,
    coinsGrant: "77500",
    title: "77 500 золота",
    description:
      "Топ-пакет: лучший курс в рамках маржи оператора (~258 спинов).",
  },
];

export function goldPackBySku(sku: string): GoldPackSeed | undefined {
  return GOLD_PACK_CATALOG.find((p) => p.sku === sku);
}

export function goldPackCoinsPerStar(pack: GoldPackSeed): number {
  const grant = Number(pack.coinsGrant);
  if (!Number.isFinite(grant) || pack.starsPrice <= 0) return 0;
  return grant / pack.starsPrice;
}
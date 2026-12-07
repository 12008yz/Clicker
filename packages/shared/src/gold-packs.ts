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

/** Каталог пополнения (зеркало seed на API). */
export const GOLD_PACK_CATALOG: GoldPackSeed[] = [
  {
    sku: "gold_pack_10k",
    starsPrice: 10,
    coinsGrant: "10000",
    title: "10 000 золота",
    description:
      "Пополнение игрового кошелька. Золото зачисляется сразу после оплаты Telegram Stars.",
  },
  {
    sku: "gold_pack_50k",
    starsPrice: 45,
    coinsGrant: "50000",
    title: "50 000 золота",
    description: "Пакет золота со скидкой к базовому курсу.",
  },
  {
    sku: "gold_pack_150k",
    starsPrice: 120,
    coinsGrant: "150000",
    title: "150 000 золота",
    description: "Выгодный пакет для активной игры.",
  },
  {
    sku: "gold_pack_500k",
    starsPrice: 350,
    coinsGrant: "500000",
    title: "500 000 золота",
    description: "Максимальный пакет золота за Stars.",
  },
];

export function goldPackBySku(sku: string): GoldPackSeed | undefined {
  return GOLD_PACK_CATALOG.find((p) => p.sku === sku);
}
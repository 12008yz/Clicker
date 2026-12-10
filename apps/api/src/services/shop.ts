import type { ShopItem, ShopInvoiceResponse } from "@tapforge/shared";
import {
  SKU_AUTOCLICK_2H,
  SKU_ENERGY_CAP_X2_2H,
  SKU_ENERGY_REGEN_X3_2H,
  SKU_MULT_X2_1H,
  SKU_OFFLINE_FULL_8H,
  SKU_OFFLINE_ENERGY_8H,
  applyXpGain,
  GOLD_PACK_CATALOG,
  parseSeasonPremiumSku,
} from "@tapforge/shared";
import type { Prisma } from "@prisma/client";
import { createStarsInvoiceLink } from "../bot/telegram-outbound.js";
import { formatTelegramApiError } from "../bot/telegram.js";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";
import { grantBoost } from "./boost.js";

const PENDING_PURCHASE_TTL_SEC = 3600;

function pendingPurchaseRedisKey(purchaseId: string): string {
  return `shop:purchase:pending:${purchaseId}`;
}

async function markPurchasePending(purchaseId: string): Promise<void> {
  try {
    await redis.setex(pendingPurchaseRedisKey(purchaseId), PENDING_PURCHASE_TTL_SEC, "1");
  } catch {
    /* webhook fallback to Postgres */
  }
}

export async function isPurchasePendingQuick(
  purchaseId: string,
): Promise<boolean> {
  try {
    return (await redis.get(pendingPurchaseRedisKey(purchaseId))) === "1";
  } catch {
    return false;
  }
}

async function clearPurchasePending(purchaseId: string): Promise<void> {
  try {
    await redis.del(pendingPurchaseRedisKey(purchaseId));
  } catch {
    /* ignore */
  }
}
import { grantSeasonPremium } from "./season.js";

const BOOST_CATALOG_SEED = [
  {
    sku: SKU_AUTOCLICK_2H,
    starsPrice: 50,
    durationSec: 2 * 60 * 60,
    title: "Автоклик 2 часа",
    description: "Усилитель в игре TapForge. Сервер начисляет очки, пока буст активен.",
    coinsGrant: null as bigint | null,
  },
  {
    sku: SKU_MULT_X2_1H,
    starsPrice: 30,
    durationSec: 60 * 60,
    title: "Усилитель ×2 (1 час)",
    description: "Удваивает клики, автоклик и офлайн на 1 час.",
    coinsGrant: null,
  },
  {
    sku: SKU_OFFLINE_FULL_8H,
    starsPrice: 20,
    durationSec: 8 * 60 * 60,
    title: "Оффлайн фарм (8 ч)",
    description:
      "Пока не тапаешь — пассивное золото (до 100% ставки тапа, без энергии). Один заход до 4 ч простоя.",
    coinsGrant: null,
  },
  {
    sku: SKU_OFFLINE_ENERGY_8H,
    starsPrice: 75,
    durationSec: 8 * 60 * 60,
    title: "Оффлайн: энергия (8 ч)",
    description:
      "В простое тратится энергия — до 1 тапа в секунду, полная награда за клик (без комбо). До 4 ч за заход.",
    coinsGrant: null,
  },
  {
    sku: SKU_ENERGY_REGEN_X3_2H,
    starsPrice: 39,
    durationSec: 2 * 60 * 60,
    title: "Быстрый заряд ×3",
    description:
      "Энергия восстанавливается в 3 раза быстрее (~3 с за единицу). Идеально для длинной серии тапов — 2 часа.",
    coinsGrant: null,
  },
  {
    sku: SKU_ENERGY_CAP_X2_2H,
    starsPrice: 44,
    durationSec: 2 * 60 * 60,
    title: "Двойной запас",
    description:
      "Лимит энергии ×2 (до 2000), сразу +500 к запасу при покупке. Сочетается с «Быстрый заряд». 2 часа.",
    coinsGrant: null,
  },
] as const;

async function grantCoinsFromPurchase(
  userId: string,
  amount: bigint,
  tx: Prisma.TransactionClient,
): Promise<void> {
  const profile = await tx.profile.findUniqueOrThrow({ where: { userId } });
  const leveled = applyXpGain(profile.level, profile.xp, amount);
  await tx.profile.update({
    where: { userId },
    data: {
      coins: profile.coins + amount,
      level: leveled.level,
      xp: leveled.xp,
    },
  });
}

export async function ensureCatalogSeeded() {
  for (const item of BOOST_CATALOG_SEED) {
    await prisma.boostCatalog.upsert({
      where: { sku: item.sku },
      create: {
        sku: item.sku,
        starsPrice: item.starsPrice,
        durationSec: item.durationSec,
        title: item.title,
        description: item.description,
        coinsGrant: item.coinsGrant,
      },
      update: {
        title: item.title,
        description: item.description,
        starsPrice: item.starsPrice,
        durationSec: item.durationSec,
        coinsGrant: item.coinsGrant,
      },
    });
  }

  for (const pack of GOLD_PACK_CATALOG) {
    const grant = BigInt(pack.coinsGrant);
    await prisma.boostCatalog.upsert({
      where: { sku: pack.sku },
      create: {
        sku: pack.sku,
        starsPrice: pack.starsPrice,
        durationSec: 0,
        title: pack.title,
        description: pack.description,
        coinsGrant: grant,
      },
      update: {
        title: pack.title,
        description: pack.description,
        starsPrice: pack.starsPrice,
        durationSec: 0,
        coinsGrant: grant,
        active: true,
      },
    });
  }
}

export async function listShop(): Promise<ShopItem[]> {
  const rows = await prisma.boostCatalog.findMany({
    where: { active: true },
    orderBy: { sku: "asc" },
  });
  return rows.map((r) => ({
    sku: r.sku,
    title: r.title,
    description: r.description,
    starsPrice: r.starsPrice,
    durationSec: r.durationSec,
    ...(r.coinsGrant != null && r.coinsGrant > 0n
      ? { coinsGrant: r.coinsGrant.toString() }
      : {}),
  }));
}

export async function createShopInvoice(
  userId: string,
  sku: string,
): Promise<
  ShopInvoiceResponse | { error: string; telegramDetail?: string }
> {
  if (!env.BOT_TOKEN) return { error: "bot_not_configured" };

  const item = await prisma.boostCatalog.findFirst({
    where: { sku, active: true },
  });
  if (!item) return { error: "sku_not_found" };

  const purchase = await prisma.purchase.create({
    data: {
      userId,
      sku: item.sku,
      status: "pending",
      starsAmount: item.starsPrice,
    },
  });
  await markPurchasePending(purchase.id);

  try {
    const link = await createStarsInvoiceLink({
      title: item.title,
      description: item.description,
      payload: purchase.id,
      starsAmount: item.starsPrice,
      priceLabel: item.title,
    });
    return { invoiceUrl: link, purchaseId: purchase.id };
  } catch (e) {
    await clearPurchasePending(purchase.id);
    await prisma.purchase
      .update({
        where: { id: purchase.id },
        data: { status: "failed" },
      })
      .catch(() => undefined);
    return {
      error: "invoice_failed",
      telegramDetail: formatTelegramApiError(e),
    };
  }
}

export async function fulfillPurchase(
  purchaseId: string,
  chargeId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const purchase = await tx.purchase.findUnique({ where: { id: purchaseId } });
    if (!purchase) return;

    const existingCharge = await tx.purchase.findFirst({
      where: { telegramPaymentChargeId: chargeId },
    });
    if (existingCharge?.status === "completed") return;

    if (purchase.status === "completed") return;

    const item = await tx.boostCatalog.findUnique({
      where: { sku: purchase.sku },
    });
    if (!item) return;

    await tx.purchase.update({
      where: { id: purchaseId },
      data: { status: "completed", telegramPaymentChargeId: chargeId },
    });
    await clearPurchasePending(purchaseId);

    if (item.coinsGrant != null && item.coinsGrant > 0n) {
      await grantCoinsFromPurchase(purchase.userId, item.coinsGrant, tx);
      return;
    }

    const seasonId = parseSeasonPremiumSku(item.sku);
    if (seasonId) {
      await grantSeasonPremium(purchase.userId, seasonId, tx);
    } else {
      await grantBoost(purchase.userId, item.sku, item.durationSec, tx);
    }
  });
}

/** Для ответа бота после оплаты. */
export async function purchaseFulfillmentKind(
  purchaseId: string,
): Promise<"gold" | "season" | "boost" | null> {
  const purchase = await prisma.purchase.findUnique({
    where: { id: purchaseId },
    include: { user: false },
  });
  if (!purchase) return null;
  const item = await prisma.boostCatalog.findUnique({
    where: { sku: purchase.sku },
  });
  if (!item) return null;
  if (item.coinsGrant != null && item.coinsGrant > 0n) return "gold";
  if (parseSeasonPremiumSku(item.sku)) return "season";
  return "boost";
}
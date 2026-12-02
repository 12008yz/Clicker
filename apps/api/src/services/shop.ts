import type { ShopItem, ShopInvoiceResponse } from "@tapforge/shared";
import {
  SKU_AUTOCLICK_2H,
  SKU_MULT_X2_1H,
  SKU_OFFLINE_FULL_8H,
  parseSeasonPremiumSku,
} from "@tapforge/shared";
import { Bot } from "grammy";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { grantBoost } from "./boost.js";
import { grantSeasonPremium } from "./season.js";

const CATALOG_SEED = [
  {
    sku: SKU_AUTOCLICK_2H,
    starsPrice: 50,
    durationSec: 2 * 60 * 60,
    title: "Автоклик 2 часа",
    description: "Усилитель в игре TapForge. Сервер начисляет очки, пока буст активен.",
  },
  {
    sku: SKU_MULT_X2_1H,
    starsPrice: 30,
    durationSec: 60 * 60,
    title: "Усилитель ×2 (1 час)",
    description: "Удваивает клики, автоклик и офлайн на 1 час.",
  },
  {
    sku: SKU_OFFLINE_FULL_8H,
    starsPrice: 20,
    durationSec: 8 * 60 * 60,
    title: "Офлайн 100% (8 ч)",
    description: "Пока активен — офлайн капает как в игре, до 8 часов.",
  },
] as const;

export async function ensureCatalogSeeded() {
  for (const item of CATALOG_SEED) {
    await prisma.boostCatalog.upsert({
      where: { sku: item.sku },
      create: item,
      update: { title: item.title, description: item.description, starsPrice: item.starsPrice, durationSec: item.durationSec },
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
  }));
}

export async function createShopInvoice(
  userId: string,
  sku: string,
): Promise<ShopInvoiceResponse | { error: string }> {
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

  const bot = new Bot(env.BOT_TOKEN);
  const link = await bot.api.createInvoiceLink(
    item.title,
    item.description,
    purchase.id,
    "",
    "XTR",
    [{ label: item.title, amount: item.starsPrice }],
  );

  return { invoiceUrl: link, purchaseId: purchase.id };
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

    const seasonId = parseSeasonPremiumSku(item.sku);
    if (seasonId) {
      await grantSeasonPremium(purchase.userId, seasonId, tx);
    } else {
      await grantBoost(purchase.userId, item.sku, item.durationSec, tx);
    }
  });
}
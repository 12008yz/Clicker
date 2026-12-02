import { Bot, InlineKeyboard } from "grammy";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { parseSeasonPremiumSku } from "@tapforge/shared";
import { fulfillPurchase } from "../services/shop.js";

export function createBot(): Bot | null {
  if (!env.BOT_TOKEN) return null;
  return new Bot(env.BOT_TOKEN);
}

export function registerBotHandlers(bot: Bot): void {
  bot.command("start", async (ctx) => {
    const payload = typeof ctx.match === "string" ? ctx.match.trim() : "";
    const from = ctx.from;
    if (from && payload) {
      const telegramId = BigInt(from.id);
      await prisma.user.upsert({
        where: { telegramId },
        create: {
          telegramId,
          username: from.username ?? null,
          firstName: from.first_name ?? null,
          pendingStartParam: payload,
          profile: { create: {} },
        },
        update: {
          username: from.username ?? null,
          firstName: from.first_name ?? null,
          pendingStartParam: payload,
        },
      });
    }

    const httpsApp = env.WEBAPP_URL.startsWith("https://");
    const appUrl = payload
      ? `${env.WEBAPP_URL}${env.WEBAPP_URL.includes("?") ? "&" : "?"}tgWebAppStartParam=${encodeURIComponent(payload)}`
      : env.WEBAPP_URL;

    if (httpsApp) {
      const keyboard = new InlineKeyboard().webApp("Играть", appUrl);
      await ctx.reply(
        "TapForge — кликай, качай уровень и получай награды за активность.",
        { reply_markup: keyboard },
      );
      return;
    }

    await ctx.reply(
      "TapForge — кликай, качай уровень и получай награды за активность.\n\n" +
        "Сейчас Mini App на HTTP (локальная разработка). Telegram откроет игру только по HTTPS: подними tunnel и пропиши WEBAPP_URL.\n\n" +
        `Пока можно открыть в браузере: ${env.WEBAPP_URL}` +
        (payload ? `\n\nПараметр старта сохранён: ${payload}` : ""),
    );
  });

  bot.command("help", async (ctx) => {
    const legalBase = env.WEBAPP_URL.replace(/\/$/, "");
    const support = env.SUPPORT_CONTACT
      ? `\nПоддержка: ${env.SUPPORT_CONTACT}`
      : "";
    await ctx.reply(
      "TapForge — казуальная игра. Открой Mini App кнопкой «Играть».\n" +
        "Покупки — только за Telegram Stars (XTR) внутри игры. Вывод очков невозможен.\n" +
        `Политика: ${legalBase}/#legal/privacy\n` +
        `Соглашение: ${legalBase}/#legal/terms` +
        support,
    );
  });

  bot.on("pre_checkout_query", async (ctx) => {
    const purchaseId = ctx.preCheckoutQuery.invoice_payload;
    const purchase = await prisma.purchase.findUnique({
      where: { id: purchaseId },
    });
    if (!purchase || purchase.status !== "pending") {
      await ctx.answerPreCheckoutQuery(false, "Заказ уже обработан или не найден");
      return;
    }
    await ctx.answerPreCheckoutQuery(true);
  });

  bot.on("message:successful_payment", async (ctx) => {
    const pay = ctx.message.successful_payment;
    if (!pay) return;
    try {
      await fulfillPurchase(pay.invoice_payload, pay.telegram_payment_charge_id);
      const purchase = await prisma.purchase.findUnique({
        where: { id: pay.invoice_payload },
      });
      const isSeason =
        purchase && parseSeasonPremiumSku(purchase.sku) !== null;
      await ctx.reply(
        isSeason
          ? "Спасибо! Season Pass активирован — забирай премиум-награды в разделе «Награды»."
          : "Спасибо! Буст активирован. Открой игру, чтобы увидеть таймер.",
      );
    } catch {
      await ctx.reply("Оплата получена, но активация задерживается. Напиши в поддержку, если буст не появится.");
    }
  });
}
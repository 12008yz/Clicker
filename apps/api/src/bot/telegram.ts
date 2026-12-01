import { Bot, InlineKeyboard } from "grammy";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { fulfillPurchase } from "../services/shop.js";

export function createBot(): Bot | null {
  if (!env.BOT_TOKEN) return null;
  return new Bot(env.BOT_TOKEN);
}

export function registerBotHandlers(bot: Bot): void {
  bot.command("start", async (ctx) => {
    const httpsApp = env.WEBAPP_URL.startsWith("https://");
    if (httpsApp) {
      const keyboard = new InlineKeyboard().webApp("Играть", env.WEBAPP_URL);
      await ctx.reply(
        "TapForge — кликай, качай уровень и получай награды за активность.",
        { reply_markup: keyboard },
      );
      return;
    }

    await ctx.reply(
      "TapForge — кликай, качай уровень и получай награды за активность.\n\n" +
        "Сейчас Mini App на HTTP (локальная разработка). Telegram откроет игру только по HTTPS: подними tunnel и пропиши WEBAPP_URL.\n\n" +
        `Пока можно открыть в браузере: ${env.WEBAPP_URL}`,
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "Открой мини-приложение кнопкой «Играть». Покупки — только за Telegram Stars внутри игры.",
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
      await ctx.reply("Спасибо! Буст активирован. Открой игру, чтобы увидеть таймер.");
    } catch {
      await ctx.reply("Оплата получена, но активация задерживается. Напиши в поддержку, если буст не появится.");
    }
  });
}
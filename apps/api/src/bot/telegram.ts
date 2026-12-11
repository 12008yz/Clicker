import { GrammyError, HttpError, type Bot } from "grammy";
import { InlineKeyboard } from "grammy";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { isReferralStartParam } from "../services/start-param.js";
import {
  fulfillPurchase,
  isPurchasePendingQuick,
  purchaseFulfillmentKind,
} from "../services/shop.js";

export { createBot } from "./telegram-client.js";

/** Скрыть BOT_TOKEN из сообщений об ошибках (HttpError часто кладёт полный URL). */
export function redactTelegramSecrets(text: string): string {
  return text
    .replace(/\/bot\d+:[A-Za-z0-9_-]+\//gi, "/bot***/")
    .replace(/\b\d{6,12}:[A-Za-z0-9_-]{20,}\b/g, "***:***");
}

function nestedErrorText(e: unknown): string {
  if (!(e instanceof Error)) {
    return e != null ? String(e) : "";
  }
  const err = e as NodeJS.ErrnoException & { cause?: unknown };
  const parts: string[] = [];
  if (err.code) parts.push(err.code);
  if (err.message.trim()) parts.push(err.message.trim());
  if (err.cause) {
    const nested = nestedErrorText(err.cause);
    if (nested) parts.push(nested);
  }
  return parts.join(" — ");
}

export function formatTelegramApiError(e: unknown): string {
  let raw: string;
  if (e instanceof GrammyError) {
    raw = e.description ?? e.message;
  } else if (e instanceof HttpError) {
    const inner = nestedErrorText(e.error ?? e);
    raw = inner ? `${e.message} — ${inner}` : e.message;
  } else if (e instanceof Error) {
    raw = nestedErrorText(e) || e.message;
  } else {
    raw = "telegram_api_failed";
  }
  return redactTelegramSecrets(raw);
}

/** Кнопка «Играть» у поля ввода в личке с ботом (не путать с «Открыть» в списке чатов — та в BotFather → Configure Mini App). */
export async function syncBotWebAppMenuButton(bot: Bot): Promise<void> {
  if (!env.WEBAPP_URL.startsWith("https://")) return;
  await bot.api.setChatMenuButton({
    menu_button: {
      type: "web_app",
      text: "Играть",
      web_app: { url: env.WEBAPP_URL },
    },
  });
}

export async function probeTelegramBotApi(): Promise<{
  ok: boolean;
  botUsername?: string;
  error?: string;
}> {
  const { telegramBotApi } = await import("./telegram-outbound.js");
  try {
    const me = await telegramBotApi<{ username?: string }>("getMe", {});
    return { ok: true, botUsername: me.username };
  } catch (e) {
    return { ok: false, error: formatTelegramApiError(e) };
  }
}

type BotLog = {
  info: (obj: Record<string, unknown>, msg?: string) => void;
  warn: (obj: Record<string, unknown>, msg?: string) => void;
  error: (obj: Record<string, unknown>, msg?: string) => void;
};

export function registerBotHandlers(bot: Bot, log?: BotLog): void {
  bot.catch((err) => {
    log?.error({ err }, "telegram bot handler error");
  });
  bot.command("start", async (ctx) => {
    const payload = typeof ctx.match === "string" ? ctx.match.trim() : "";
    const from = ctx.from;
    if (from) {
      const telegramId = BigInt(from.id);
      await prisma.user.upsert({
        where: { telegramId },
        create: {
          telegramId,
          username: from.username ?? null,
          firstName: from.first_name ?? null,
          pendingStartParam: payload || null,
          profile: { create: {} },
        },
        update: {
          username: from.username ?? null,
          firstName: from.first_name ?? null,
          ...(payload && !isReferralStartParam(payload)
            ? { pendingStartParam: payload }
            : {}),
          comboAnomalyHits: 0,
          fraudSuspect: false,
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
    const support = env.SUPPORT_CONTACT
      ? `\nПоддержка: ${env.SUPPORT_CONTACT}`
      : "";
    await ctx.reply(
      "TapForge — казуальная игра. Открой Mini App кнопкой «Играть».\n" +
        "Покупки — только за Telegram Stars (XTR) внутри игры. Вывод очков невозможен.\n" +
        "Политика и пользовательское соглашение — в игре, вкладка «Профиль»." +
        support,
    );
  });

  bot.on("pre_checkout_query", async (ctx) => {
    const started = Date.now();
    const purchaseId = ctx.preCheckoutQuery.invoice_payload?.trim() ?? "";
    try {
      if (!purchaseId) {
        await ctx.answerPreCheckoutQuery(false, "Некорректный заказ");
        return;
      }
      if (await isPurchasePendingQuick(purchaseId)) {
        const quick = await prisma.purchase.findUnique({
          where: { id: purchaseId },
          select: { status: true },
        });
        if (quick?.status === "pending") {
          await ctx.answerPreCheckoutQuery(true);
          log?.info(
            { purchaseId, ms: Date.now() - started, via: "redis" },
            "pre_checkout ok",
          );
          return;
        }
      }
      const purchase = await prisma.purchase.findUnique({
        where: { id: purchaseId },
        select: { status: true },
      });
      if (!purchase) {
        log?.warn({ purchaseId }, "pre_checkout: purchase not found");
        await ctx.answerPreCheckoutQuery(false, "Заказ не найден");
        return;
      }
      if (purchase.status !== "pending") {
        log?.warn(
          { purchaseId, status: purchase.status },
          "pre_checkout: not pending",
        );
        await ctx.answerPreCheckoutQuery(false, "Заказ уже обработан");
        return;
      }
      await ctx.answerPreCheckoutQuery(true);
      log?.info(
        { purchaseId, ms: Date.now() - started },
        "pre_checkout ok",
      );
    } catch (err) {
      log?.error({ err, purchaseId }, "pre_checkout failed");
      try {
        await ctx.answerPreCheckoutQuery(false, "Ошибка сервера — попробуй снова");
      } catch {
        /* ignore */
      }
    }
  });

  bot.on("message:successful_payment", async (ctx) => {
    const pay = ctx.message.successful_payment;
    if (!pay) return;
    try {
      await fulfillPurchase(pay.invoice_payload, pay.telegram_payment_charge_id);
      const kind = await purchaseFulfillmentKind(pay.invoice_payload);
      const msg =
        kind === "gold"
          ? "Спасибо! Золото зачислено на кошелёк — открой игру."
          : kind === "season"
            ? "Спасибо! Season Pass активирован — забирай премиум-награды в разделе «Задания»."
            : "Спасибо! Буст активирован. Открой игру, чтобы увидеть таймер.";
      await ctx.reply(msg);
    } catch {
      await ctx.reply("Оплата получена, но активация задерживается. Напиши в поддержку, если буст не появится.");
    }
  });
}
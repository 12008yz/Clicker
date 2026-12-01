import { Bot, InlineKeyboard } from "grammy";
import { env } from "../config/env.js";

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
}

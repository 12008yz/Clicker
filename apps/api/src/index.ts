import Fastify from "fastify";
import compress from "@fastify/compress";
import cors from "@fastify/cors";
import { webhookCallback } from "grammy";
import { env } from "./config/env.js";
import {
  createBot,
  formatTelegramApiError,
  registerBotHandlers,
  syncBotWebAppMenuButton,
} from "./bot/telegram.js";
import { authRoutes } from "./routes/auth.js";
import { meRoutes } from "./routes/me.js";
import { meAdminMessagingRoutes } from "./routes/me-admin-messaging.js";
import { meAdminVoucherRoutes } from "./routes/me-admin-vouchers.js";
import { meAdminStatsRoutes } from "./routes/me-admin-stats.js";
import { broadcastMediaRoutes } from "./routes/broadcast-media.js";
import { healthRoutes } from "./routes/health.js";
import { gameRoutes } from "./routes/game.js";
import { shopRoutes } from "./routes/shop.js";
import { questRoutes } from "./routes/quests.js";
import { cosmeticsRoutes } from "./routes/cosmetics.js";
import { leaderboardRoutes } from "./routes/leaderboard.js";
import { playerRoutes } from "./routes/player.js";
import { referralRoutes } from "./routes/referral.js";
import { shareRoutes } from "./routes/share.js";
import { clanRoutes } from "./routes/clan.js";
import { seasonRoutes } from "./routes/season.js";
import { exchangeRoutes } from "./routes/exchange.js";
import { lootRoutes } from "./routes/loot.js";
import { slotRoutes } from "./routes/slot.js";
import { legalRoutes } from "./routes/legal.js";
import { ensureClansSeeded } from "./services/clan.js";
import { ensureActiveSeason } from "./services/season.js";
import { adminRoutes } from "./routes/admin.js";
import { ensureCatalogSeeded } from "./services/shop.js";
import { ensureCosmeticsSeeded } from "./services/cosmetics-seed.js";
import { ensureGameConfigSeeded } from "./services/game-config.js";
import { startWeeklyCron } from "./jobs/weekly-cron.js";
import { prisma } from "./lib/prisma.js";
import { redis } from "./lib/redis.js";

/** Рассылка: JSON с dataUrl (base64) до ~5.5 МБ при файле 4 МБ. */
const BODY_LIMIT_BYTES = 8 * 1024 * 1024;

const app = Fastify({
  logger: { level: env.LOG_LEVEL },
  bodyLimit: BODY_LIMIT_BYTES,
});

await app.register(compress, {
  global: true,
  encodings: ["br", "gzip", "deflate"],
});

await app.register(cors, {
  origin: (origin, cb) => {
    // Mini App и браузер: тот же домен; на части Android Origin пустой/null
    if (!origin || origin === "null" || origin === env.CORS_ORIGIN) {
      cb(null, true);
      return;
    }
    cb(new Error("CORS"), false);
  },
  methods: ["GET", "POST", "PATCH", "OPTIONS"],
});

await healthRoutes(app);
await meRoutes(app);
await meAdminMessagingRoutes(app);
await meAdminVoucherRoutes(app);
await meAdminStatsRoutes(app);
await broadcastMediaRoutes(app);
await authRoutes(app, env.BOT_TOKEN);
await gameRoutes(app);
await shopRoutes(app);
await questRoutes(app);
await cosmeticsRoutes(app);
await leaderboardRoutes(app);
await playerRoutes(app);
await referralRoutes(app);
await clanRoutes(app);
await seasonRoutes(app);
await exchangeRoutes(app);
await lootRoutes(app);
await slotRoutes(app);
await legalRoutes(app);
await adminRoutes(app);
await ensureCatalogSeeded();
await ensureCosmeticsSeeded();
await ensureGameConfigSeeded();
await ensureClansSeeded();
await ensureActiveSeason();
startWeeklyCron(app.log);

const bot = createBot();
await shareRoutes(app, bot);

if (env.TELEGRAM_PROXY?.trim()) {
  app.log.info("Telegram outbound: TELEGRAM_PROXY задан");
} else if (bot) {
  app.log.warn(
    "Telegram outbound: TELEGRAM_PROXY не задан — рассылка/getMe с VPS могут не работать без прокси",
  );
}

if (bot) {
  registerBotHandlers(bot, app.log);

  if (env.USE_POLLING) {
    app.log.info("Telegram bot: long polling (dev)");
    void bot.start({
      onStart: () => app.log.info("grammY polling started"),
    }).catch((err: unknown) => {
      app.log.error(
        { err },
        "grammY polling failed (invalid BOT_TOKEN?) — API keeps running; mock auth still works",
      );
    });
  } else {
    const path = env.TELEGRAM_WEBHOOK_PATH.startsWith("/")
      ? env.TELEGRAM_WEBHOOK_PATH
      : `/${env.TELEGRAM_WEBHOOK_PATH}`;
    const handler = env.BOT_SECRET_TOKEN
      ? webhookCallback(bot, "fastify", { secretToken: env.BOT_SECRET_TOKEN })
      : webhookCallback(bot, "fastify");
    app.post(path, handler);
    app.log.info({ path }, "Telegram webhook registered");
  }
} else {
  app.log.warn("BOT_TOKEN not set — only mock auth works");
}

const shutdown = async () => {
  try {
    if (bot?.isRunning()) {
      await bot.stop();
    }
  } catch {
    /* ignore */
  }
  await prisma.$disconnect();
  redis.disconnect();
  await app.close();
  process.exit(0);
};

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());

try {
  await app.listen({ port: env.PORT, host: "0.0.0.0" });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

if (bot) {
  void syncBotWebAppMenuButton(bot)
    .then(() => {
      app.log.info(
        { webAppUrl: env.WEBAPP_URL },
        "Telegram menu button → Mini App",
      );
    })
    .catch((err: unknown) => {
      app.log.warn(
        { error: formatTelegramApiError(err), webAppUrl: env.WEBAPP_URL },
        "setChatMenuButton не удался (TELEGRAM_PROXY?) — API работает",
      );
    });
}

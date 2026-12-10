import {
  ENERGY_REGEN_MS,
  TAP_BASE_COINS,
} from "@tapforge/shared";
import type { FastifyInstance } from "fastify";
import { probeTelegramBotApi } from "../bot/telegram.js";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { checkRedis } from "../lib/redis.js";

type TelegramProbe = Awaited<ReturnType<typeof probeTelegramBotApi>>;

type WebhookHealth = {
  url: string | null;
  preCheckoutAllowed: boolean;
  lastError: string | null;
  pendingUpdates: number;
};

let cachedTelegramProbe: { at: number; value: TelegramProbe } | null = null;
let cachedWebhookInfo: { at: number; value: WebhookHealth | null } | null =
  null;
const TELEGRAM_PROBE_TTL_MS = 60_000;

async function telegramProbeCached(): Promise<TelegramProbe> {
  const now = Date.now();
  if (
    cachedTelegramProbe &&
    now - cachedTelegramProbe.at < TELEGRAM_PROBE_TTL_MS
  ) {
    return cachedTelegramProbe.value;
  }
  const value = await probeTelegramBotApi();
  cachedTelegramProbe = { at: now, value };
  return value;
}

async function webhookHealthCached(): Promise<WebhookHealth | null> {
  if (env.USE_POLLING || !env.BOT_TOKEN?.trim()) return null;
  const now = Date.now();
  if (
    cachedWebhookInfo &&
    now - cachedWebhookInfo.at < TELEGRAM_PROBE_TTL_MS
  ) {
    return cachedWebhookInfo.value;
  }
  try {
    const { telegramBotApi } = await import("../bot/telegram-outbound.js");
    const info = await telegramBotApi<{
      url?: string;
      allowed_updates?: string[];
      last_error_message?: string | null;
      pending_update_count?: number;
    }>("getWebhookInfo", {});
    const allowed = info.allowed_updates;
    const preCheckoutAllowed =
      !allowed ||
      allowed.length === 0 ||
      allowed.includes("pre_checkout_query");
    const value: WebhookHealth = {
      url: info.url ?? null,
      preCheckoutAllowed,
      lastError: info.last_error_message ?? null,
      pendingUpdates: info.pending_update_count ?? 0,
    };
    cachedWebhookInfo = { at: now, value };
    return value;
  } catch {
    cachedWebhookInfo = { at: now, value: null };
    return null;
  }
}

export async function healthRoutes(app: FastifyInstance) {
  app.get("/health", async (_request, reply) => {
    let db = false;
    let redisOk = false;

    try {
      await prisma.$queryRaw`SELECT 1`;
      db = true;
    } catch {
      db = false;
    }

    redisOk = await checkRedis();

    let activeSkus = 0;
    if (db) {
      try {
        activeSkus = await prisma.boostCatalog.count({ where: { active: true } });
      } catch {
        activeSkus = 0;
      }
    }

    const starsReady = Boolean(env.BOT_TOKEN?.trim()) && db;
    let telegramApi: { ok: boolean; botUsername?: string; error?: string } = {
      ok: false,
    };
    const webhook =
      starsReady && !env.USE_POLLING
        ? await webhookHealthCached()
        : null;
    if (starsReady) {
      telegramApi = await telegramProbeCached();
    }
    const ok = db && redisOk;
    const status = {
      status: ok ? "ok" : "degraded",
      db,
      redis: redisOk,
      payments: {
        starsReady,
        telegramApiOk: telegramApi.ok,
        telegramBot: telegramApi.botUsername ?? null,
        telegramProxy: Boolean(env.TELEGRAM_PROXY?.trim()),
        telegramUpdates: env.USE_POLLING ? "polling" : "webhook",
        activeSkus,
        ...(telegramApi.error && !telegramApi.ok
          ? { telegramError: telegramApi.error }
          : {}),
        ...(webhook
          ? {
              webhookUrl: webhook.url,
              webhookPreCheckout: webhook.preCheckoutAllowed,
              webhookLastError: webhook.lastError,
              webhookPendingUpdates: webhook.pendingUpdates,
            }
          : {}),
      },
      /** Сверка после деплоя: curl /health | jq .economy */
      economy: {
        tapBaseCoins: TAP_BASE_COINS,
        energyRegenMs: ENERGY_REGEN_MS,
      },
      git: process.env.BUILD_GIT_SHA ?? null,
    };

    if (!ok) {
      return reply.code(503).send(status);
    }
    return status;
  });
}
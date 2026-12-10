import {
  ENERGY_REGEN_MS,
  TAP_BASE_COINS,
} from "@tapforge/shared";
import type { FastifyInstance } from "fastify";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { checkRedis } from "../lib/redis.js";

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
    const ok = db && redisOk;
    const status = {
      status: ok ? "ok" : "degraded",
      db,
      redis: redisOk,
      payments: {
        starsReady,
        telegramUpdates: env.USE_POLLING ? "polling" : "webhook",
        activeSkus,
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
import {
  ENERGY_REGEN_MS,
  TAP_BASE_COINS,
} from "@tapforge/shared";
import type { FastifyInstance } from "fastify";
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

    const ok = db && redisOk;
    const status = {
      status: ok ? "ok" : "degraded",
      db,
      redis: redisOk,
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
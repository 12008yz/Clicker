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
    };

    if (!ok) {
      return reply.code(503).send(status);
    }
    return status;
  });
}
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { env } from "../config/env.js";
import { validateInitData } from "../auth/telegram-init-data.js";
import { signToken } from "../auth/jwt.js";
import { ensureMockUser, getMeByUserId, upsertUserFromTelegram } from "../services/user.js";

const bodySchema = z.object({
  initData: z.string().min(1).optional(),
  mock: z.boolean().optional(),
});

export async function authRoutes(app: FastifyInstance, botToken?: string) {
  app.post("/auth/telegram", async (request, reply) => {
    const parsed = bodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }

    if (parsed.data.mock) {
      if (!env.DEV_ALLOW_MOCK_AUTH) {
        return reply.code(403).send({ error: "mock_disabled" });
      }
      const me = await ensureMockUser();
      const token = signToken({
        sub: me.user.id,
        telegramId: me.user.telegramId,
      });
      return { token, me };
    }

    if (!parsed.data.initData) {
      return reply.code(400).send({ error: "init_data_required" });
    }
    if (!botToken) {
      return reply.code(503).send({ error: "bot_not_configured" });
    }

    const init = validateInitData(parsed.data.initData, botToken);
    if (!init) {
      return reply.code(401).send({ error: "invalid_init_data" });
    }

    const user = await upsertUserFromTelegram(init.user, init.startParam);
    if (user.bannedAt) {
      return reply.code(403).send({ error: "banned" });
    }

    const token = signToken({
      sub: user.id,
      telegramId: user.telegramId.toString(),
    });
    const me = await getMeByUserId(user.id);
    if (!me) {
      return reply.code(500).send({ error: "profile_missing" });
    }
    return { token, me };
  });
}
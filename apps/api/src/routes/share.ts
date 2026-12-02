import type { Bot } from "grammy";
import type { FastifyInstance } from "fastify";
import { requireUser } from "../middleware/auth.js";
import {
  ShareInviteConfigError,
  createInvitePreparedMessage,
} from "../services/share-invite.js";

export async function shareRoutes(app: FastifyInstance, bot: Bot | null) {
  app.post("/share/invite-prepared", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    if (!bot) {
      await reply.code(503).send({
        error: "bot_unavailable",
        message: "BOT_TOKEN не настроен.",
      });
      return;
    }

    try {
      return await createInvitePreparedMessage(userId);
    } catch (err) {
      if (err instanceof ShareInviteConfigError) {
        const status = err.code === "user_not_found" ? 404 : 503;
        await reply.code(status).send({ error: err.code, message: err.message });
        return;
      }
      throw err;
    }
  });
}
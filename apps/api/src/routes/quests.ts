import type { FastifyInstance } from "fastify";
import { requireUser } from "../middleware/auth.js";
import { claimQuest, getQuestsToday } from "../services/quests.js";
import { tryUpdateStreakDay } from "../services/streak.js";

export async function questRoutes(app: FastifyInstance) {
  app.get("/quests/today", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;
    return getQuestsToday(userId);
  });

  app.post("/quests/claim/:questId", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const questId = (request.params as { questId: string }).questId;
    const result = await claimQuest(userId, questId);
    if ("error" in result) {
      const code =
        result.error === "quest_incomplete" || result.error === "already_claimed"
          ? 409
          : 404;
      return reply.code(code).send({ error: result.error });
    }
    await tryUpdateStreakDay(userId);
    return result;
  });
}
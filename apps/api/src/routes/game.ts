import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { CLICK_BATCH_MAX, CLICK_BATCH_MIN } from "@tapforge/shared";
import { requireUser } from "../middleware/auth.js";
import { processClick, processSync } from "../services/game.js";
import { claimChest } from "../services/chest.js";
import { getOnlinePlayerCount } from "../services/presence.js";
import { RateLimitUnavailable } from "../services/rate-limit.js";

const clickBody = z.object({
  count: z.number().int().min(CLICK_BATCH_MIN).max(CLICK_BATCH_MAX),
});

export async function gameRoutes(app: FastifyInstance) {
  app.get("/game/online", async () => ({
    online: await getOnlinePlayerCount(),
  }));

  app.post("/game/click", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const parsed = clickBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }

    try {
      const result = await processClick(userId, parsed.data.count);
      if (!result) {
        return reply.code(404).send({ error: "profile_not_found" });
      }
      return result;
    } catch (e) {
      if (e instanceof RateLimitUnavailable) {
        return reply.code(503).send({ error: "rate_limit_unavailable" });
      }
      throw e;
    }
  });

  app.post("/game/sync", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const result = await processSync(userId);
    if (!result) {
      return reply.code(404).send({ error: "profile_not_found" });
    }
    return result;
  });

  app.post("/game/chest/claim", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const result = await claimChest(userId);
    if ("error" in result) {
      const code = result.error === "already_claimed" ? 409 : 400;
      return reply.code(code).send({ error: result.error });
    }
    return result;
  });
}
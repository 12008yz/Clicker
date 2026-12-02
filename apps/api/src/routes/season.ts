import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../middleware/auth.js";
import {
  claimSeasonTier,
  getSeasonCurrent,
} from "../services/season.js";

const claimBody = z.object({
  tier: z.number().int().positive(),
  track: z.enum(["free", "premium"]),
});

export async function seasonRoutes(app: FastifyInstance) {
  app.get("/season/current", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;
    return getSeasonCurrent(userId);
  });

  app.post("/season/claim-tier", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const parsed = claimBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }

    const result = await claimSeasonTier(
      userId,
      parsed.data.tier,
      parsed.data.track,
    );
    if ("error" in result) {
      const code =
        result.error === "already_claimed"
          ? 409
          : result.error === "insufficient_xp" ||
              result.error === "premium_locked"
            ? 403
            : 404;
      return reply.code(code).send({ error: result.error });
    }
    return result;
  });
}
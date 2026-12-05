import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../middleware/auth.js";
import { getPublicPlayerProfile } from "../services/player.js";

const paramsSchema = z.object({
  userId: z.string().min(8).max(64),
});

export async function playerRoutes(app: FastifyInstance) {
  app.get("/players/:userId", async (request, reply) => {
    const viewerUserId = await requireUser(request, reply);
    if (!viewerUserId) return;

    const parsed = paramsSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_id" });
    }

    const profile = await getPublicPlayerProfile(
      viewerUserId,
      parsed.data.userId,
    );
    if (!profile) {
      return reply.code(404).send({ error: "not_found" });
    }
    return profile;
  });
}
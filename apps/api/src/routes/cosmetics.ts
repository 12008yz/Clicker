import type { FastifyInstance } from "fastify";
import { requireUser } from "../middleware/auth.js";
import { listCosmetics } from "../services/quests.js";

export async function cosmeticsRoutes(app: FastifyInstance) {
  app.get("/cosmetics", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;
    return listCosmetics(userId);
  });
}
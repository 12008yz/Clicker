import type { FastifyInstance } from "fastify";
import { requireUser } from "../middleware/auth.js";
import { getMeByUserId } from "../services/user.js";

export async function meRoutes(app: FastifyInstance) {
  app.get("/me", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;
    const me = await getMeByUserId(userId);
    if (!me) {
      return reply.code(403).send({ error: "forbidden" });
    }
    return me;
  });
}
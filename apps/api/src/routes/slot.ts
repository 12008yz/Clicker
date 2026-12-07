import type { FastifyInstance } from "fastify";
import { requireUser } from "../middleware/auth.js";
import { spinSlotMachine } from "../services/slot.js";

export async function slotRoutes(app: FastifyInstance) {
  app.post("/slot/spin", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const result = await spinSlotMachine(userId);
    if ("error" in result) {
      const code = result.error === "insufficient_coins" ? 409 : 400;
      return reply.code(code).send({ error: result.error });
    }
    return reply.send(result);
  });
}
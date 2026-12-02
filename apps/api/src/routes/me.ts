import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../middleware/auth.js";
import { setCosmeticEquipped } from "../services/cosmetics-equip.js";
import { getMeByUserId } from "../services/user.js";

const patchCosmeticsBody = z.object({
  cosmeticId: z.string().min(1),
  equipped: z.boolean(),
});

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

  app.patch("/me/cosmetics", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const parsed = patchCosmeticsBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }

    const result = await setCosmeticEquipped(
      userId,
      parsed.data.cosmeticId,
      parsed.data.equipped,
    );
    if ("error" in result) {
      const code = result.error === "not_owned" ? 403 : 404;
      return reply.code(code).send({ error: result.error });
    }
    const me = await getMeByUserId(userId);
    return me;
  });
}
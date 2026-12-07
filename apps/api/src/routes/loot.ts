import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { LOOT_CASE_STANDARD_ID, LOOT_CASE_WELCOME_ID } from "@tapforge/shared";
import { requireUser } from "../middleware/auth.js";
import {
  getLootStatus,
  listLootWins,
  openCase,
  spinWheel,
} from "../services/loot.js";

const caseBody = z.object({
  caseId: z.enum([LOOT_CASE_WELCOME_ID, LOOT_CASE_STANDARD_ID]),
});

export async function lootRoutes(app: FastifyInstance) {
  app.get("/loot/status", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;
    return reply.send(await getLootStatus(userId));
  });

  app.get("/loot/wins", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;
    return reply.send(await listLootWins(userId));
  });

  app.post("/loot/spin-wheel", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const result = await spinWheel(userId);
    if ("error" in result) {
      const code = result.error === "insufficient_coins" ? 409 : 400;
      return reply.code(code).send({ error: result.error });
    }
    return reply.send({
      segmentId: result.segmentId,
      reward: result.reward,
      coinsSpent: result.coinsSpent,
      welcomeCaseAvailable: result.welcomeCaseAvailable,
      profile: result.profile,
    });
  });

  app.post("/loot/open-case", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const parsed = caseBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }

    const result = await openCase(userId, parsed.data.caseId);
    if ("error" in result) {
      const code =
        result.error === "insufficient_coins"
          ? 409
          : result.error === "welcome_already_claimed"
            ? 409
            : 400;
      return reply.code(code).send({ error: result.error });
    }
    return result;
  });
}
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { EXCHANGE_DIAMONDS_MAX_PER_REQUEST } from "@tapforge/shared";
import { requireUser } from "../middleware/auth.js";
import {
  exchangeCoinsForDiamonds,
  getExchangeInfo,
  getExchangeLimits,
} from "../services/exchange.js";

const bodySchema = z.object({
  count: z.number().int().min(1).max(EXCHANGE_DIAMONDS_MAX_PER_REQUEST),
});

export async function exchangeRoutes(app: FastifyInstance) {
  app.get("/exchange/info", async (_request, reply) => {
    return reply.send(getExchangeInfo());
  });

  app.get("/exchange/limits", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;
    return reply.send(await getExchangeLimits(userId));
  });

  app.post("/exchange/coins-for-diamonds", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const parsed = bodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }

    const result = await exchangeCoinsForDiamonds(userId, parsed.data.count);
    if ("error" in result) {
      const code =
        result.error === "insufficient_coins"
          ? 409
          : result.error === "weekly_cap_exceeded"
            ? 429
            : 400;
      return reply.code(code).send({ error: result.error });
    }
    return result;
  });
}
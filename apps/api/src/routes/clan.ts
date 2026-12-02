import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../middleware/auth.js";
import {
  getClanLeaderboard,
  getClanMe,
  joinClanByCode,
  leaveClan,
} from "../services/clan.js";

const joinBody = z.object({
  code: z.string().min(2).max(32),
});

export async function clanRoutes(app: FastifyInstance) {
  app.get("/clan/me", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;
    return getClanMe(userId);
  });

  app.post("/clan/join", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const parsed = joinBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }

    const result = await joinClanByCode(userId, parsed.data.code);
    if ("error" in result) {
      const code = result.error === "clan_not_found" ? 404 : 409;
      return reply.code(code).send({ error: result.error });
    }
    return getClanMe(userId);
  });

  app.post("/clan/leave", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const result = await leaveClan(userId);
    if ("error" in result) {
      return reply.code(409).send({ error: result.error });
    }
    return getClanMe(userId);
  });

  app.get("/leaderboard/clan", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;
    return getClanLeaderboard(userId);
  });
}
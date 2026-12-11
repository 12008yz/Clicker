import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../middleware/auth.js";
import { parseLeaderboardPeriod } from "@tapforge/shared";
import { getLeaderboard, getLeaderboardWeek } from "../services/leaderboard.js";
import { openLeaderboardPrize } from "../services/leaderboard-prize.js";

const prizeOpenBody = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

function parseLimit(raw: string | undefined): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed)
    ? Math.min(50, Math.max(1, Math.floor(parsed)))
    : 50;
}

export async function leaderboardRoutes(app: FastifyInstance) {
  app.get("/leaderboard", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const q = request.query as { limit?: string; period?: string };
    const period = parseLeaderboardPeriod(q.period);
    return getLeaderboard(period, userId, parseLimit(q.limit));
  });

  app.get("/leaderboard/week", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const q = request.query as { limit?: string };
    return getLeaderboardWeek(userId, parseLimit(q.limit));
  });

  app.post("/leaderboard/prize/open", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const parsed = prizeOpenBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }

    const result = await openLeaderboardPrize(userId, parsed.data.weekStart);
    if ("error" in result) {
      const code =
        result.error === "no_prize" || result.error === "already_opened"
          ? 409
          : result.error === "week_not_closed"
            ? 400
            : 400;
      return reply.code(code).send({ error: result.error });
    }
    return reply.send(result);
  });
}
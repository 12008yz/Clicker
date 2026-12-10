import type { FastifyInstance } from "fastify";
import { requireUser } from "../middleware/auth.js";
import { parseLeaderboardPeriod } from "@tapforge/shared";
import { getLeaderboard, getLeaderboardWeek } from "../services/leaderboard.js";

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
}
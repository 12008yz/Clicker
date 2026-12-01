import type { FastifyInstance } from "fastify";
import { requireUser } from "../middleware/auth.js";
import { getLeaderboardWeek } from "../services/leaderboard.js";

export async function leaderboardRoutes(app: FastifyInstance) {
  app.get("/leaderboard/week", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const q = request.query as { limit?: string };
    const parsed = Number(q.limit);
    const limit = Number.isFinite(parsed)
      ? Math.min(50, Math.max(1, Math.floor(parsed)))
      : 50;
    return getLeaderboardWeek(userId, limit);
  });
}
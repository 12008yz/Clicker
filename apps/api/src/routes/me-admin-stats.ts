import type { FastifyInstance } from "fastify";
import { requireUser } from "../middleware/auth.js";
import {
  getAdminDashboardStats,
  parseAdminStatsPeriod,
} from "../services/admin-stats.js";
import { requireAppAdminUserId } from "../services/app-admin.js";

async function guardAppAdmin(
  request: Parameters<typeof requireUser>[0],
  reply: Parameters<typeof requireUser>[1],
): Promise<string | null> {
  const userId = await requireUser(request, reply);
  if (!userId) return null;
  const ok = await requireAppAdminUserId(userId);
  if (!ok) {
    reply.code(403).send({ error: "forbidden" });
    return null;
  }
  return userId;
}

export async function meAdminStatsRoutes(app: FastifyInstance) {
  app.get<{ Querystring: { period?: string } }>(
    "/me/admin/stats",
    async (request, reply) => {
      if (!(await guardAppAdmin(request, reply))) return;
      const period = parseAdminStatsPeriod(request.query.period);
      return getAdminDashboardStats(period);
    },
  );
}
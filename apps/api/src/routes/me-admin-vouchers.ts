import type { FastifyInstance } from "fastify";
import { requireUser } from "../middleware/auth.js";
import {
  fulfillAdminVoucherWin,
  listAdminVoucherQueue,
} from "../services/admin-vouchers.js";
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

export async function meAdminVoucherRoutes(app: FastifyInstance) {
  app.get("/me/admin/voucher-queue", async (request, reply) => {
    if (!(await guardAppAdmin(request, reply))) return;
    return listAdminVoucherQueue();
  });

  app.post<{ Params: { winId: string } }>(
    "/me/admin/voucher-queue/:winId/fulfill",
    async (request, reply) => {
      if (!(await guardAppAdmin(request, reply))) return;
      const winId = request.params.winId?.trim();
      if (!winId) {
        return reply.code(400).send({ error: "invalid_win_id" });
      }
      const result = await fulfillAdminVoucherWin(winId);
      if (!result.ok) {
        if (result.reason === "already") {
          return reply.code(409).send({ error: "already_fulfilled" });
        }
        return reply.code(404).send({ error: "not_found" });
      }
      return { ok: true as const };
    },
  );
}
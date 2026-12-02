import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAdmin } from "../middleware/admin-auth.js";
import {
  banUser,
  getWeeklyExport,
  logGift,
  setFraudFlag,
} from "../services/admin.js";

const giftLogBody = z.object({
  userId: z.string().min(1),
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().max(500).optional(),
});

const fraudBody = z.object({
  fraud: z.boolean(),
});

export async function adminRoutes(app: FastifyInstance) {
  await app.register(
    async (admin) => {
      admin.addHook("preHandler", async (request, reply) => {
        const ok = await requireAdmin(request, reply);
        if (!ok) return reply;
      });

      admin.get("/weekly-export", async (request) => {
        const q = request.query as { top?: string; week?: string };
        const parsedTop = Number(q.top);
        const top = Number.isFinite(parsedTop)
          ? Math.min(50, Math.max(1, Math.floor(parsedTop)))
          : 5;
        const week =
          typeof q.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(q.week)
            ? q.week
            : undefined;
        return getWeeklyExport(top, week);
      });

      admin.post("/gift-log", async (request, reply) => {
        const parsed = giftLogBody.safeParse(request.body);
        if (!parsed.success) {
          return reply.code(400).send({ error: "invalid_body" });
        }
        const result = await logGift(parsed.data);
        if ("error" in result) {
          const code = result.error === "already_logged" ? 409 : 404;
          return reply.code(code).send(result);
        }
        return reply.code(201).send(result);
      });

      admin.post("/users/:id/ban", async (request, reply) => {
        const id = (request.params as { id: string }).id;
        const result = await banUser(id);
        if ("error" in result) {
          return reply.code(404).send(result);
        }
        return result;
      });

      admin.post("/users/:id/fraud-flag", async (request, reply) => {
        const id = (request.params as { id: string }).id;
        const parsed = fraudBody.safeParse(request.body);
        if (!parsed.success) {
          return reply.code(400).send({ error: "invalid_body" });
        }
        const result = await setFraudFlag(id, parsed.data.fraud);
        if ("error" in result) {
          return reply.code(404).send(result);
        }
        return result;
      });
    },
    { prefix: "/admin" },
  );
}
import type { FastifyInstance } from "fastify";
import { requireUser } from "../middleware/auth.js";
import {
  broadcastUploadBodySchema,
  messageSendBodySchema,
} from "../schemas/admin-message.js";
import { saveBroadcastUpload } from "../services/admin-broadcast-media.js";
import { z } from "zod";
import {
  getMessagingStats,
  listBroadcastRecipientTelegramIds,
  lookupUser,
  sendAdminBroadcast,
  sendPlayerContactCardToAdmin,
} from "../services/admin-messaging.js";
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

export async function meAdminMessagingRoutes(app: FastifyInstance) {
  app.get("/me/admin/messaging/stats", async (request, reply) => {
    if (!(await guardAppAdmin(request, reply))) return;
    return getMessagingStats();
  });

  app.get("/me/admin/messaging/recipients", async (request, reply) => {
    if (!(await guardAppAdmin(request, reply))) return;
    return listBroadcastRecipientTelegramIds();
  });

  app.get("/me/admin/messaging/users/lookup", async (request, reply) => {
    if (!(await guardAppAdmin(request, reply))) return;
    const q = request.query as {
      userId?: string;
      telegramId?: string;
      username?: string;
    };
    const user = await lookupUser(q);
    if (!user) return reply.code(404).send({ error: "not_found" });
    return {
      ...user,
      telegramId: user.telegramId.toString(),
    };
  });

  const playerContactBody = z
    .object({
      userId: z.string().min(1).optional(),
      telegramId: z.string().min(1).optional(),
    })
    .refine((b) => Boolean(b.userId || b.telegramId), {
      message: "user_required",
    });

  app.post("/me/admin/messaging/player-contact", async (request, reply) => {
    const adminUserId = await guardAppAdmin(request, reply);
    if (!adminUserId) return;
    const parsed = playerContactBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }
    const result = await sendPlayerContactCardToAdmin(adminUserId, parsed.data);
    if ("error" in result) {
      const code =
        result.error === "bot_not_configured"
          ? 503
          : result.error === "not_found"
            ? 404
            : result.error === "forbidden"
              ? 403
              : 400;
      return reply.code(code).send({ error: result.error });
    }
    return { sent: true };
  });

  app.post("/me/admin/messaging/send", async (request, reply) => {
    if (!(await guardAppAdmin(request, reply))) return;
    const parsed = messageSendBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }
    if (
      parsed.data.target === "user" &&
      !parsed.data.userId &&
      !parsed.data.telegramId
    ) {
      return reply.code(400).send({ error: "user_required" });
    }
    const result = await sendAdminBroadcast(parsed.data);
    if ("error" in result) {
      const code = result.error === "bot_not_configured" ? 503 : 400;
      return reply.code(code).send(result);
    }
    return result;
  });

  app.post("/me/admin/messaging/upload", async (request, reply) => {
    if (!(await guardAppAdmin(request, reply))) return;
    const parsed = broadcastUploadBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }
    try {
      return await saveBroadcastUpload(parsed.data.dataUrl);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "upload_failed";
      const code =
        msg === "image_too_large" ? 413 : msg === "invalid_image_data" ? 400 : 400;
      return reply.code(code).send({ error: msg });
    }
  });
}
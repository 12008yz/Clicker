import type { FastifyInstance } from "fastify";
import { requireUser } from "../middleware/auth.js";
import { getReferralLink, getReferralMe } from "../services/referral.js";

export async function referralRoutes(app: FastifyInstance) {
  app.get("/referral/link", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;
    return getReferralLink(userId);
  });

  app.get("/referral/me", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;
    return getReferralMe(userId);
  });
}
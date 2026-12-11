import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../middleware/auth.js";
import { getReferralLink, getReferralMe } from "../services/referral.js";
import { openReferralCase } from "../services/referral-case.js";

const caseOpenBody = z.object({
  referralId: z.string().min(1),
});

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

  app.post("/referral/case/open", async (request, reply) => {
    const userId = await requireUser(request, reply);
    if (!userId) return;

    const parsed = caseOpenBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid_body" });
    }

    const result = await openReferralCase(userId, parsed.data.referralId);
    if ("error" in result) {
      const code =
        result.error === "no_case" ? 409 : result.error === "invalid_grant" ? 400 : 400;
      return reply.code(code).send({ error: result.error });
    }
    return reply.send(result);
  });
}
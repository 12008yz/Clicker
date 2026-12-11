import type { FastifyInstance } from "fastify";
import { LEGAL_DOCS, isLegalDocId } from "@tapforge/shared";

export async function legalRoutes(app: FastifyInstance) {
  app.get("/legal/:doc", async (request, reply) => {
    const doc = String((request.params as { doc?: string }).doc ?? "");
    if (!isLegalDocId(doc)) {
      return reply.code(404).send({ error: "not_found" });
    }
    return LEGAL_DOCS[doc];
  });
}
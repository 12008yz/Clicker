import type { FastifyInstance } from "fastify";
import { LEGAL_DOCS, type LegalDocId } from "@tapforge/shared";

const DOCS: LegalDocId[] = ["privacy", "terms"];

export async function legalRoutes(app: FastifyInstance) {
  app.get("/legal/:doc", async (request, reply) => {
    const doc = String((request.params as { doc?: string }).doc ?? "");
    if (!DOCS.includes(doc as LegalDocId)) {
      return reply.code(404).send({ error: "not_found" });
    }
    return LEGAL_DOCS[doc as LegalDocId];
  });
}
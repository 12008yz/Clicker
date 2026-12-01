import type { FastifyInstance, FastifyRequest } from "fastify";
import { verifyToken } from "../auth/jwt.js";
import { getMeByUserId } from "../services/user.js";

function getBearerToken(request: FastifyRequest): string | null {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice(7);
}

export async function meRoutes(app: FastifyInstance) {
  app.get("/me", async (request, reply) => {
    const token = getBearerToken(request);
    if (!token) {
      return reply.code(401).send({ error: "unauthorized" });
    }
    const payload = verifyToken(token);
    if (!payload) {
      return reply.code(401).send({ error: "invalid_token" });
    }
    const me = await getMeByUserId(payload.sub);
    if (!me) {
      return reply.code(403).send({ error: "forbidden" });
    }
    return me;
  });
}
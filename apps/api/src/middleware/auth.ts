import type { FastifyReply, FastifyRequest } from "fastify";
import { resolveUserForJwt } from "../auth/resolve-user.js";
import { verifyToken } from "../auth/jwt.js";

export type AuthedRequest = FastifyRequest & { userId: string };

export async function requireUser(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<string | null> {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    await reply.code(401).send({ error: "unauthorized" });
    return null;
  }
  const payload = verifyToken(header.slice(7));
  if (!payload) {
    await reply.code(401).send({ error: "invalid_token" });
    return null;
  }
  const resolved = await resolveUserForJwt(payload);
  if (!resolved) {
    await reply.code(401).send({ error: "session_stale" });
    return null;
  }
  (request as AuthedRequest).userId = resolved.userId;
  return resolved.userId;
}
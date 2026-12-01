import type { FastifyReply, FastifyRequest } from "fastify";
import { verifyToken } from "../auth/jwt.js";
import { prisma } from "../lib/prisma.js";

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
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { bannedAt: true },
  });
  if (!user || user.bannedAt) {
    await reply.code(403).send({ error: "forbidden" });
    return null;
  }
  (request as AuthedRequest).userId = payload.sub;
  return payload.sub;
}
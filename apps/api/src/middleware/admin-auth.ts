import { timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { env } from "../config/env.js";

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

function clientIp(request: FastifyRequest): string {
  const forwarded = request.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0]!.trim();
  }
  return request.ip;
}

export async function requireAdmin(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<boolean> {
  if (env.ADMIN_IP_ALLOWLIST) {
    const allowed = env.ADMIN_IP_ALLOWLIST.split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const ip = clientIp(request);
    if (!allowed.includes(ip)) {
      await reply.code(403).send({ error: "ip_not_allowed" });
      return false;
    }
  }

  const header = request.headers.authorization;
  if (!header?.startsWith("Basic ")) {
    await reply
      .header("WWW-Authenticate", 'Basic realm="tapforge-admin"')
      .code(401)
      .send({ error: "unauthorized" });
    return false;
  }

  let decoded: string;
  try {
    decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  } catch {
    await reply.code(401).send({ error: "unauthorized" });
    return false;
  }

  const colon = decoded.indexOf(":");
  const user = colon >= 0 ? decoded.slice(0, colon) : decoded;
  const pass = colon >= 0 ? decoded.slice(colon + 1) : "";

  if (!safeEqual(user, env.ADMIN_USER) || !safeEqual(pass, env.ADMIN_PASS)) {
    await reply
      .header("WWW-Authenticate", 'Basic realm="tapforge-admin"')
      .code(401)
      .send({ error: "unauthorized" });
    return false;
  }

  return true;
}
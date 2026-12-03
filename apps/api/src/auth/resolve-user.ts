import type { JwtPayload } from "./jwt.js";
import { prisma } from "../lib/prisma.js";

export type ResolvedUser = {
  userId: string;
  telegramId: bigint;
};

function parseTelegramId(raw: string | undefined): bigint | null {
  if (!raw) return null;
  try {
    return BigInt(raw);
  } catch {
    return null;
  }
}

/** JWT.sub может устареть (сброс БД, старый токен). Всегда можно вернуться к telegram_id. */
export async function resolveUserForJwt(
  payload: JwtPayload,
): Promise<ResolvedUser | null> {
  const tgId = parseTelegramId(payload.telegramId);

  if (payload.sub) {
    const bySub = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, telegramId: true, bannedAt: true },
    });
    if (bySub && !bySub.bannedAt) {
      if (tgId === null || bySub.telegramId === tgId) {
        return { userId: bySub.id, telegramId: bySub.telegramId };
      }
    }
  }

  if (tgId !== null) {
    const byTg = await prisma.user.findUnique({
      where: { telegramId: tgId },
      select: { id: true, telegramId: true, bannedAt: true },
    });
    if (byTg && !byTg.bannedAt) {
      return { userId: byTg.id, telegramId: byTg.telegramId };
    }
  }

  return null;
}
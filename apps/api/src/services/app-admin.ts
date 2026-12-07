import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";

const MOCK_DEV_TELEGRAM_ID = 9_000_000_001n;

function adminTelegramIdSet(): Set<string> {
  const set = new Set<string>();
  const raw = env.ADMIN_TELEGRAM_IDS?.trim();
  if (raw) {
    for (const part of raw.split(",")) {
      const id = part.trim();
      if (id) set.add(id);
    }
  }
  if (env.DEV_ALLOW_MOCK_AUTH) {
    set.add(MOCK_DEV_TELEGRAM_ID.toString());
  }
  return set;
}

let cached: Set<string> | null = null;

function ids(): Set<string> {
  if (!cached) cached = adminTelegramIdSet();
  return cached;
}

export function isAppAdminTelegramId(telegramId: bigint): boolean {
  return ids().has(telegramId.toString());
}

export async function requireAppAdminUserId(
  userId: string,
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { telegramId: true, bannedAt: true },
  });
  if (!user || user.bannedAt) return false;
  return isAppAdminTelegramId(user.telegramId);
}
import type {
  ClanLeaderboardEntry,
  ClanLeaderboardResponse,
  ClanMeResponse,
} from "@tapforge/shared";
import { weekBoundsForNow } from "@tapforge/shared";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { getWeekRowsCached, scoreFromRow } from "./leaderboard.js";
import { loadGameConfigWeights } from "./game-config.js";

const CLAN_DISCLAIMER =
  "Клановый счёт — сумма очков top-20 активных участников за неделю. Вступление по коду; членство в чате Telegram сейчас не проверяем.";

const CLAN_SEED = [
  {
    code: "FORGE1",
    title: "Кузня Альфа",
    chatKey: "chat_test1",
  },
  {
    code: "FORGE2",
    title: "Кузня Бета",
    chatKey: "chat_test2",
  },
] as const;

export async function ensureClansSeeded(): Promise<void> {
  for (const row of CLAN_SEED) {
    await prisma.clan.upsert({
      where: { code: row.code },
      create: row,
      update: { title: row.title, chatKey: row.chatKey },
    });
  }
}

export async function getClanMe(userId: string): Promise<ClanMeResponse> {
  const member = await prisma.clanMember.findUnique({
    where: { userId },
    include: {
      clan: {
        include: { _count: { select: { members: true } } },
      },
    },
  });
  if (!member) return { clan: null };

  return {
    clan: {
      id: member.clan.id,
      title: member.clan.title,
      code: member.clan.code,
      memberCount: member.clan._count.members,
    },
  };
}

export async function tryJoinClanByChatKey(
  userId: string,
  chatKey: string,
): Promise<boolean> {
  await ensureClansSeeded();
  const clan = await prisma.clan.findFirst({
    where: { chatKey },
  });
  if (!clan) return false;
  return joinClanInternal(userId, clan.id);
}

export async function joinClanByCode(
  userId: string,
  code: string,
): Promise<{ ok: true } | { error: string }> {
  await ensureClansSeeded();
  const clan = await prisma.clan.findUnique({
    where: { code: code.trim().toUpperCase() },
  });
  if (!clan) return { error: "clan_not_found" };
  const ok = await joinClanInternal(userId, clan.id);
  return ok ? { ok: true } : { error: "already_in_clan" };
}

async function joinClanInternal(userId: string, clanId: string): Promise<boolean> {
  const existing = await prisma.clanMember.findUnique({ where: { userId } });
  if (existing) {
    if (existing.clanId === clanId) return true;
    return false;
  }
  await prisma.clanMember.create({
    data: { userId, clanId },
  });
  return true;
}

export async function leaveClan(userId: string): Promise<{ ok: true } | { error: string }> {
  const existing = await prisma.clanMember.findUnique({ where: { userId } });
  if (!existing) return { error: "not_in_clan" };
  await prisma.clanMember.delete({ where: { userId } });
  return { ok: true };
}

export async function getClanLeaderboard(
  viewerUserId: string,
  limit = 20,
): Promise<ClanLeaderboardResponse> {
  await ensureClansSeeded();
  const weights = await loadGameConfigWeights();
  const { weekStart, weekEnd } = weekBoundsForNow(new Date(), env.GAME_TIMEZONE);
  const weeklyRows = await getWeekRowsCached(weekStart, weekEnd);
  const scoreByUser = new Map(
    weeklyRows.map((row) => [
      row.userId,
      scoreFromRow(row, weights, { forPrize: false }),
    ]),
  );

  const clans = await prisma.clan.findMany({
    include: {
      members: { select: { userId: true } },
    },
  });

  const ranked: Omit<ClanLeaderboardEntry, "rank">[] = clans
    .map((clan) => {
      const scores = clan.members
        .map((m) => scoreByUser.get(m.userId) ?? 0)
        .filter((s) => s > 0)
        .sort((a, b) => b - a)
        .slice(0, 20);
      const total = scores.reduce((a, b) => a + b, 0);
      if (total <= 0) return null;
      return {
        clanId: clan.id,
        title: clan.title,
        score: total,
        topMembers: scores.length,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r != null)
    .sort((a, b) => b.score - a.score || a.clanId.localeCompare(b.clanId));

  const entries: ClanLeaderboardEntry[] = ranked
    .slice(0, limit)
    .map((item, i) => ({ ...item, rank: i + 1 }));

  const myMember = await prisma.clanMember.findUnique({
    where: { userId: viewerUserId },
    select: { clanId: true },
  });

  let myClan: ClanLeaderboardResponse["myClan"] = null;
  if (myMember) {
    const idx = ranked.findIndex((r) => r.clanId === myMember.clanId);
    myClan =
      idx >= 0
        ? { rank: idx + 1, score: ranked[idx]!.score }
        : { rank: null, score: 0 };
  }

  return {
    weekStart,
    weekEnd,
    entries,
    myClan,
    disclaimer: CLAN_DISCLAIMER,
  };
}
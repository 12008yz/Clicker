import {
  type PublicPlayerProfile,
  streakFireTier,
  weekBoundsForNow,
} from "@tapforge/shared";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { loadGameConfigWeights } from "./game-config.js";
import {
  displayName,
  getWeekRowsCached,
  rankWeeklyRows,
  scoreFromRow,
} from "./leaderboard.js";

export async function getPublicPlayerProfile(
  viewerUserId: string,
  targetUserId: string,
): Promise<PublicPlayerProfile | null> {
  const user = await prisma.user.findUnique({
    where: { id: targetUserId },
    include: {
      profile: true,
      clanMember: { include: { clan: true } },
    },
  });
  if (!user || user.bannedAt || !user.profile) return null;

  const weights = await loadGameConfigWeights();
  const { weekStart, weekEnd } = weekBoundsForNow(new Date(), env.GAME_TIMEZONE);
  const rows = await getWeekRowsCached(weekStart, weekEnd);
  const ranked = rankWeeklyRows(rows, weights, { forPrize: false });
  const weekItem = ranked.find((r) => r.row.userId === targetUserId);
  const rawWeek = rows.find((r) => r.userId === targetUserId);
  const weekScore =
    weekItem?.score ??
    (rawWeek ? scoreFromRow(rawWeek, weights, { forPrize: false }) : 0);

  const equipped = await prisma.userCosmetic.findMany({
    where: { userId: targetUserId, equipped: true },
    include: { cosmetic: true },
  });

  return {
    userId: user.id,
    displayName: displayName(user),
    photoUrl: user.photoUrl,
    isSelf: viewerUserId === targetUserId,
    level: user.profile.level,
    streakDays: user.profile.streakDays,
    streakFireTier: streakFireTier(user.profile.streakDays),
    equippedCosmetics: equipped.map((e) => ({
      id: e.cosmetic.id,
      title: e.cosmetic.title,
      kind: e.cosmetic.kind,
    })),
    clan: user.clanMember
      ? { title: user.clanMember.clan.title, code: user.clanMember.clan.code }
      : null,
    weekActivity: {
      weekStart,
      weekEnd,
      rank: weekItem?.rank ?? null,
      score: weekScore,
    },
  };
}

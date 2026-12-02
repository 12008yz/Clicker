import {
  advanceComboState,
  AUTOCLICK_INTERVAL_MS,
  AUTOCLICK_MAX_TICKS_PER_SYNC,
  AUTOCLICK_PER_TICK,
  COMBO_FRAUD_HIT_THRESHOLD,
  OFFLINE_CAP_MS,
  OFFLINE_PCT_DEFAULT,
  applyXpGain,
  baseClickValue,
  comboStateFromStreak,
  streakFireTier,
  settleClickEarn,
  ENERGY_PER_TAP,
  parseComboIntervals,
  serializeComboIntervals,
} from "@tapforge/shared";
import { regenEnergy } from "./energy.js";
import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import {
  coinMultFromBoosts,
  hasActiveAutoclick,
  hasActiveOfflineFull,
} from "./boost.js";
import { bumpChestProgress, getChestStatus } from "./chest.js";
import { doubleDayCoinMult } from "./game-config-runtime.js";
import { tryUpdateStreakDay } from "./streak.js";
import { allowClickBurst } from "./rate-limit.js";
import { toGameProfile } from "./profile-map.js";
import { recordQuestActivity } from "./quests.js";
import { addSeasonXpFromCoins } from "./season.js";
import type { ClickResponse, SyncResponse } from "@tapforge/shared";

/** Офлайн только если игрок не кликал столько миллисекунд. */
const OFFLINE_IDLE_MS = 60_000;

function hourBucketUtc(d: Date): Date {
  return new Date(
    Date.UTC(
      d.getUTCFullYear(),
      d.getUTCMonth(),
      d.getUTCDate(),
      d.getUTCHours(),
    ),
  );
}

async function recordClickAggregate(
  db: Prisma.TransactionClient,
  userId: string,
  count: number,
) {
  const hour = hourBucketUtc(new Date());
  await db.clickAggregate.upsert({
    where: { userId_hour: { userId, hour } },
    create: { userId, hour, count },
    update: { count: { increment: count } },
  });
}

export async function processClick(
  userId: string,
  count: number,
): Promise<ClickResponse | null> {
  const { allowed: rlAllowed, rejected: rlRejected } = await allowClickBurst(
    userId,
    count,
  );

  let questPatch: {
    clicks: number;
    coinsEarned: bigint;
    comboTier: number;
  } | null = null;

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${userId} FOR UPDATE`;

    const profile = await tx.profile.findUnique({
      where: { userId },
    });
    if (!profile) return null;

    const now = new Date();
    const regen = regenEnergy(
      profile.energy,
      profile.energyMax,
      profile.lastEnergyAt,
      now,
    );
    const maxByEnergy = Math.floor(regen.energy / ENERGY_PER_TAP);
    const allowed = Math.min(rlAllowed, maxByEnergy);
    const rejected = count - allowed + rlRejected;

    if (allowed <= 0) {
      const rested = await tx.profile.update({
        where: { userId },
        data: {
          energy: regen.energy,
          lastEnergyAt: regen.lastEnergyAt,
        },
      });
      return {
        profile: toGameProfile(rested),
        earned: "0",
        rejected: count,
        combo: comboStateFromStreak(profile.comboStreak),
      };
    }

    const comboNow = advanceComboState({
      streak: profile.comboStreak,
      lastRequestAtMs: profile.lastClickRequestAt?.getTime() ?? null,
      recentIntervalsMs: parseComboIntervals(profile.comboRecentIntervals),
      nowMs: now.getTime(),
      clickAccepted: true,
    });

    if (comboNow.machineAnomaly) {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (user && !user.fraudSuspect) {
        const hits = user.comboAnomalyHits + 1;
        await tx.user.update({
          where: { id: userId },
          data: {
            comboAnomalyHits: hits,
            ...(hits >= COMBO_FRAUD_HIT_THRESHOLD
              ? { fraudSuspect: true }
              : {}),
          },
        });
      }
    }

    const boostMult = await coinMultFromBoosts(userId, tx);
    const dayMult = await doubleDayCoinMult(now);
    const settled = settleClickEarn(
      profile.level,
      allowed,
      comboNow.mult * boostMult * dayMult,
      profile.earnRemainderMilli,
    );
    const earned = settled.coins;
    const xpGain = earned;
    const leveled = applyXpGain(profile.level, profile.xp, xpGain);
    const energySpent = allowed * ENERGY_PER_TAP;

    const updated = await tx.profile.update({
      where: { userId },
      data: {
        coins: profile.coins + earned,
        level: leveled.level,
        xp: leveled.xp,
        lastActiveAt: now,
        energy: regen.energy - energySpent,
        lastEnergyAt: regen.lastEnergyAt,
        comboStreak: comboNow.streak,
        lastClickRequestAt: now,
        comboRecentIntervals: serializeComboIntervals(
          comboNow.recentIntervalsMs,
        ),
        earnRemainderMilli: settled.remainderMilli,
      },
    });

    await recordClickAggregate(tx, userId, allowed);
    await bumpChestProgress(tx, userId, allowed);
    await addSeasonXpFromCoins(userId, earned, tx);

    questPatch = {
      clicks: allowed,
      coinsEarned: earned,
      comboTier: comboNow.tier,
    };

    return {
      profile: toGameProfile(updated),
      earned: earned.toString(),
      rejected,
      combo: comboStateFromStreak(comboNow.streak),
    };
  });

  if (!result) return null;

  if (questPatch) {
    await recordQuestActivity(userId, questPatch);
    await tryUpdateStreakDay(userId);
  }

  const streakRow = await prisma.profile.findUnique({
    where: { userId },
    select: { streakDays: true },
  });
  const streakDays = streakRow?.streakDays ?? 0;

  return {
    ...result,
    streakDays,
    streakFireTier: streakFireTier(streakDays),
    chest: await getChestStatus(userId),
  };
}

export async function processSync(userId: string): Promise<SyncResponse | null> {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${userId} FOR UPDATE`;

    const profile = await tx.profile.findUnique({ where: { userId } });
    if (!profile) return null;

    const now = new Date();
    const regen = regenEnergy(
      profile.energy,
      profile.energyMax,
      profile.lastEnergyAt,
      now,
    );
    const lastSync = profile.lastSyncAt ?? profile.lastActiveAt ?? now;
    let offlineEarned = 0n;
    let autoclickEarned = 0n;
    let nextAutoclickAt = profile.lastAutoclickAt;

    const lastActive = profile.lastActiveAt ?? lastSync;
    const idleMs = now.getTime() - lastActive.getTime();
    const deltaMs = Math.max(0, now.getTime() - lastSync.getTime());
    const cappedMs = Math.min(deltaMs, OFFLINE_CAP_MS);

    const boostMult = await coinMultFromBoosts(userId, tx);
    const dayMult = await doubleDayCoinMult(now);
    const coinFactor = boostMult * dayMult;
    const autoclick = await hasActiveAutoclick(userId, tx);

    if (autoclick) {
      const tickFrom = profile.lastAutoclickAt ?? lastSync;
      const rawTicks = Math.floor(
        (now.getTime() - tickFrom.getTime()) / AUTOCLICK_INTERVAL_MS,
      );
      const ticks = Math.min(
        Math.max(0, rawTicks),
        AUTOCLICK_MAX_TICKS_PER_SYNC,
      );
      autoclickEarned = BigInt(
        Math.floor(
          AUTOCLICK_PER_TICK *
            ticks *
            baseClickValue(profile.level) *
            coinFactor,
        ),
      );
      if (ticks > 0) {
        nextAutoclickAt = new Date(
          tickFrom.getTime() + ticks * AUTOCLICK_INTERVAL_MS,
        );
      }
    } else if (idleMs >= OFFLINE_IDLE_MS && cappedMs > 1000 && lastSync < now) {
      const offlinePct = (await hasActiveOfflineFull(userId, tx))
        ? 1
        : OFFLINE_PCT_DEFAULT;
      const rate =
        baseClickValue(profile.level) * offlinePct * coinFactor;
      const ticks = Math.floor(cappedMs / 1000);
      offlineEarned = BigInt(Math.floor(rate * ticks));
    }

    const totalGain = offlineEarned + autoclickEarned;
    const leveled = applyXpGain(profile.level, profile.xp, totalGain);

    const updated = await tx.profile.update({
      where: { userId },
      data: {
        coins: profile.coins + totalGain,
        level: leveled.level,
        xp: leveled.xp,
        lastSyncAt: now,
        lastActiveAt: now,
        lastAutoclickAt: nextAutoclickAt,
        energy: regen.energy,
        lastEnergyAt: regen.lastEnergyAt,
      },
    });

    const showSummary = offlineEarned > 0n || autoclickEarned > 0n;
    await addSeasonXpFromCoins(userId, totalGain, tx);

    return {
      profile: toGameProfile(updated),
      offlineEarned: offlineEarned.toString(),
      autoclickEarned: autoclickEarned.toString(),
      showSummary,
    };
  });

  if (result) await recordQuestActivity(userId, { sync: true });
  return result;
}

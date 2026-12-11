import {
  advanceComboState,
  AUTOCLICK_INTERVAL_MS,
  AUTOCLICK_MAX_TICKS_PER_SYNC,
  AUTOCLICK_PER_TICK,
  COMBO_FRAUD_HIT_THRESHOLD,
  OFFLINE_CAP_MS,
  applyXpGain,
  comboMultForStreak,
  comboStateFromStreak,
  comboTierForStreak,
  streakFireTier,
  settleClickEarn,
  ENERGY_PER_TAP,
  parseComboIntervals,
  serializeComboIntervals,
  activityClicksFromOfflineCoins,
  offlinePctActive,
  offlineSyncSeconds,
  ENERGY_REGEN_MS,
  effectiveEnergyMax,
  effectiveEnergyRegenMs,
  simulateOfflineEnergyFarm,
  regenEnergy,
} from "@tapforge/shared";
import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import {
  applyEnergyRegen,
  coinMultFromBoosts,
  hasActiveAutoclick,
  hasActiveOfflineFull,
  hasActiveOfflineEnergyFarm,
  getActiveBoosts,
  loadEnergyBoostMods,
} from "./boost.js";
import { bumpChestProgress, getChestStatus } from "./chest.js";
import { doubleDayCoinMult } from "./game-config-runtime.js";
import { tryUpdateStreakDay } from "./streak.js";
import { allowClickBurst } from "./rate-limit.js";
import { toGameProfile } from "./profile-map.js";
import { invalidateWeekLeaderboardCache } from "./leaderboard.js";
import { recordQuestActivity } from "./quests.js";
import { addSeasonXpFromCoins } from "./season.js";
import { tryGrantSignupMilestoneBonus } from "./signup-milestone.js";
import { creditReferrerTapCommission } from "./referral-commission.js";
import { touchOnlinePresence } from "./presence.js";
import {
  attributeMultBoostEarned,
  attributeSyncBoostEarnings,
} from "./boost-earn.js";
import type { ClickResponse, SyncResponse } from "@tapforge/shared";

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
  const { allowed: rlAllowed } = await allowClickBurst(userId, count);

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${userId} FOR UPDATE`;

    const profile = await tx.profile.findUnique({
      where: { userId },
    });
    if (!profile) return null;

    const now = new Date();
    const energyMods = await loadEnergyBoostMods(userId, tx);
    const regen = applyEnergyRegen(profile, now, energyMods);
    const maxByEnergy = Math.floor(regen.energy / ENERGY_PER_TAP);
    const allowed = Math.min(rlAllowed, maxByEnergy);

    if (allowed <= 0) {
      const rested = await tx.profile.update({
        where: { userId },
        data: {
          energy: regen.energy,
          lastEnergyAt: regen.lastEnergyAt,
        },
      });
      return {
        profile: toGameProfile(rested, { energyMods }),
        earned: "0",
        rejected: count,
        combo: comboStateFromStreak(profile.comboStreak),
        activityClicks: 0,
      };
    }

    const boostMult = await coinMultFromBoosts(userId, tx);
    const dayMult = await doubleDayCoinMult(now);
    let earned = 0n;
    let remainderMilli = profile.earnRemainderMilli;
    let streak = profile.comboStreak;
    let lastAt = profile.lastClickRequestAt?.getTime() ?? null;
    let intervals = parseComboIntervals(profile.comboRecentIntervals);
    let machineAnomaly = false;
    const multStack = boostMult * dayMult;
    let processedClicks = 0;

    const trackAntibotIntervals = allowed === 1;

    for (let i = 0; i < allowed; i++) {
      const step = advanceComboState({
        streak,
        lastRequestAtMs: lastAt,
        recentIntervalsMs: intervals,
        nowMs: now.getTime(),
        clickAccepted: true,
        recordIntervalForAntibot: trackAntibotIntervals && i === 0,
      });
      streak = step.streak;
      intervals = step.recentIntervalsMs;
      lastAt = step.lastRequestAtMs;
      processedClicks += 1;

      const settledStep = settleClickEarn(
        profile.level,
        1,
        step.mult * multStack,
        remainderMilli,
      );
      earned += settledStep.coins;
      remainderMilli = settledStep.remainderMilli;

      if (step.machineAnomaly) {
        machineAnomaly = true;
        break;
      }
    }

    if (machineAnomaly) {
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
    } else if (allowed > 0) {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (user && user.comboAnomalyHits > 0) {
        const hits = user.comboAnomalyHits - 1;
        await tx.user.update({
          where: { id: userId },
          data: {
            comboAnomalyHits: hits,
            ...(user.fraudSuspect && hits < COMBO_FRAUD_HIT_THRESHOLD
              ? { fraudSuspect: false }
              : {}),
          },
        });
      }
    }

    const comboNow = {
      streak,
      tier: comboTierForStreak(streak),
      mult: comboMultForStreak(streak),
      machineAnomaly,
      recentIntervalsMs: intervals,
      lastRequestAtMs: lastAt ?? now.getTime(),
    };

    const settled = { coins: earned, remainderMilli };
    const xpGain = earned;
    const leveled = applyXpGain(profile.level, profile.xp, xpGain);
    const energySpent = processedClicks * ENERGY_PER_TAP;

    const newTotalClicks = profile.totalClicks + processedClicks;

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
        totalClicks: newTotalClicks,
      },
    });

    const signupMilestoneReward =
      processedClicks > 0
        ? await tryGrantSignupMilestoneBonus(tx, userId, newTotalClicks)
        : null;

    await recordClickAggregate(tx, userId, processedClicks);
    await bumpChestProgress(tx, userId, processedClicks);
    await addSeasonXpFromCoins(userId, earned, tx);

    if (processedClicks > 0) {
      await recordQuestActivity(
        userId,
        {
          clicks: processedClicks,
          coinsEarned: earned,
          comboTier: comboNow.tier,
        },
        { now, tx },
      );
    }

    if (earned > 0n && boostMult > 1) {
      await attributeMultBoostEarned(tx, userId, earned, boostMult);
    }

    if (earned > 0n) {
      await creditReferrerTapCommission(tx, userId, earned);
    }

    return {
      profile: toGameProfile(updated, { energyMods }),
      earned: earned.toString(),
      rejected: count - processedClicks,
      combo: comboStateFromStreak(comboNow.streak),
      activityClicks: processedClicks,
      signupMilestoneReward,
    };
  });

  if (!result) return null;

  if ((result.activityClicks ?? 0) > 0) {
    invalidateWeekLeaderboardCache();
    await tryUpdateStreakDay(userId);
  }

  void touchOnlinePresence(userId);

  const { activityClicks: _ac, ...clickResponse } = result;

  const streakRow = await prisma.profile.findUnique({
    where: { userId },
    select: { streakDays: true },
  });
  const streakDays = streakRow?.streakDays ?? 0;

  return {
    ...clickResponse,
    boosts: await getActiveBoosts(userId),
    streakDays,
    streakFireTier: streakFireTier(streakDays),
    chest: await getChestStatus(userId),
    ...(result.signupMilestoneReward
      ? { signupMilestoneReward: result.signupMilestoneReward }
      : {}),
  };
}

export async function processSync(userId: string): Promise<SyncResponse | null> {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT user_id FROM profiles WHERE user_id = ${userId} FOR UPDATE`;

    const profile = await tx.profile.findUnique({ where: { userId } });
    if (!profile) return null;

    const now = new Date();
    const energyMods = await loadEnergyBoostMods(userId, tx);
    const regen = applyEnergyRegen(profile, now, energyMods);
    let syncEnergy = regen.energy;
    let syncLastEnergyAt = regen.lastEnergyAt;
    const lastSync = profile.lastSyncAt ?? profile.lastActiveAt ?? now;
    let offlineEarned = 0n;
    let autoclickEarned = 0n;
    let nextAutoclickAt = profile.lastAutoclickAt;
    let remainderMilli = profile.earnRemainderMilli;

    const boostMult = await coinMultFromBoosts(userId, tx);
    const dayMult = await doubleDayCoinMult(now);
    const coinFactor = boostMult * dayMult;
    const autoclick = await hasActiveAutoclick(userId, tx);
    let activityClicks = 0;
    let offlineUsedEnergyFarm = false;

    if (autoclick) {
      const tickFrom = profile.lastAutoclickAt ?? lastSync;
      const rawTicks = Math.floor(
        (now.getTime() - tickFrom.getTime()) / AUTOCLICK_INTERVAL_MS,
      );
      const ticks = Math.min(
        Math.max(0, rawTicks),
        AUTOCLICK_MAX_TICKS_PER_SYNC,
      );
      const autoclickSettled = settleClickEarn(
        profile.level,
        ticks,
        AUTOCLICK_PER_TICK * coinFactor,
        remainderMilli,
      );
      autoclickEarned = autoclickSettled.coins;
      remainderMilli = autoclickSettled.remainderMilli;
      if (ticks > 0) {
        activityClicks += ticks;
        nextAutoclickAt = new Date(
          tickFrom.getTime() + ticks * AUTOCLICK_INTERVAL_MS,
        );
      }
    } else {
      const offlineSeconds = offlineSyncSeconds({
        nowMs: now.getTime(),
        lastSyncMs: lastSync.getTime(),
        lastActiveMs: profile.lastActiveAt?.getTime() ?? null,
        offlineCapMs: OFFLINE_CAP_MS,
      });
      if (offlineSeconds > 0) {
        const energyFarm = await hasActiveOfflineEnergyFarm(userId, tx);
        if (energyFarm) {
          offlineUsedEnergyFarm = true;
          const cap = effectiveEnergyMax(profile.energyMax, energyMods);
          const regenMs = effectiveEnergyRegenMs(ENERGY_REGEN_MS, energyMods);
          const atWindowStart = applyEnergyRegen(profile, lastSync, energyMods);
          const farm = simulateOfflineEnergyFarm({
            level: profile.level,
            coinFactor,
            remainderMilli,
            offlineSeconds,
            startEnergy: atWindowStart.energy,
            startLastEnergyAt: atWindowStart.lastEnergyAt,
            windowStartMs: lastSync.getTime(),
            energyCap: cap,
            regenMs,
          });
          offlineEarned = farm.coins;
          remainderMilli = farm.remainderMilli;
          if (farm.tapsSimulated > 0) activityClicks = farm.tapsSimulated;
          const tail = regenEnergy(
            farm.energy,
            cap,
            farm.lastEnergyAt,
            now,
            regenMs,
          );
          syncEnergy = tail.energy;
          syncLastEnergyAt = tail.lastEnergyAt;
        } else {
          const offlinePct = offlinePctActive(
            await hasActiveOfflineFull(userId, tx),
          );
          const offlineSettled = settleClickEarn(
            profile.level,
            offlineSeconds,
            offlinePct * coinFactor,
            remainderMilli,
          );
          offlineEarned = offlineSettled.coins;
          remainderMilli = offlineSettled.remainderMilli;
        }
      }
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
        lastAutoclickAt: nextAutoclickAt,
        energy: syncEnergy,
        lastEnergyAt: syncLastEnergyAt,
        earnRemainderMilli: remainderMilli,
      },
    });

    const showSummary = offlineEarned > 0n || autoclickEarned > 0n;
    await addSeasonXpFromCoins(userId, totalGain, tx);

    await attributeSyncBoostEarnings(tx, userId, {
      boostMult,
      autoclickEarned,
      offlineEarned,
      offlineEnergyFarm: offlineUsedEnergyFarm,
    });

    if (offlineEarned > 0n && activityClicks === 0) {
      activityClicks += activityClicksFromOfflineCoins(offlineEarned);
    }

    await recordQuestActivity(
      userId,
      {
        sync: true,
        clicks: activityClicks > 0 ? activityClicks : undefined,
        coinsEarned: totalGain > 0n ? totalGain : undefined,
      },
      { now, tx },
    );

    const leaderboardDirty =
      activityClicks > 0 || offlineEarned > 0n || autoclickEarned > 0n;

    return {
      profile: toGameProfile(updated, { energyMods }),
      offlineEarned: offlineEarned.toString(),
      autoclickEarned: autoclickEarned.toString(),
      showSummary,
      leaderboardDirty,
    };
  });

  if (result) {
    if (result.leaderboardDirty) {
      invalidateWeekLeaderboardCache(true);
    }
    void touchOnlinePresence(userId);
    const { leaderboardDirty: _lb, ...syncPayload } = result;
    return {
      ...syncPayload,
      boosts: await getActiveBoosts(userId),
    };
  }
  return result;
}

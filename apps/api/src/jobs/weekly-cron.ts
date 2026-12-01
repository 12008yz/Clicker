import cron from "node-cron";
import { weekBoundsForNow } from "@tapforge/shared";
import { env } from "../config/env.js";
import { redis } from "../lib/redis.js";
import { snapshotWeeklyActivity } from "../services/weekly-snapshot.js";

const LOCK_KEY = "tapforge:cron:weekly_snapshot";
const PROD_LOCK_MS = 120_000;

type CronLog = {
  info: (o: unknown, msg?: string) => void;
  error: (o: unknown, msg?: string) => void;
};

function lockTtlMs(): number {
  if (!env.STAGE_WEEK_SECONDS) return PROD_LOCK_MS;
  return Math.max(1_000, env.STAGE_WEEK_SECONDS * 1000 - 500);
}

async function withCronLock(log: CronLog, fn: () => Promise<void>): Promise<void> {
  try {
    if (redis.status !== "ready") {
      await redis.connect();
    }
    const ok = await redis.set(LOCK_KEY, "1", "PX", lockTtlMs(), "NX");
    if (ok !== "OK") return;
    await fn();
  } catch (err) {
    log.error(err, "weekly_activity snapshot failed");
  }
}

async function runSnapshot(log: CronLog) {
  await withCronLock(log, async () => {
    const result = await snapshotWeeklyActivity();
    log.info(result, "weekly_activity snapshot done");
  });
}

/** Пн 00:05 Europe/Moscow или интервал STAGE_WEEK_SECONDS на staging. */
export function startWeeklyCron(log: CronLog): void {
  if (env.STAGE_WEEK_SECONDS) {
    const sec = env.STAGE_WEEK_SECONDS;
    log.info({ sec }, "weekly snapshot: stage interval");
    setInterval(
      () =>
        void withCronLock(log, async () => {
          const bounds = weekBoundsForNow(new Date(), env.GAME_TIMEZONE);
          const result = await snapshotWeeklyActivity(bounds);
          log.info(result, "weekly_activity stage snapshot");
        }),
      sec * 1000,
    );
    return;
  }

  cron.schedule(
    "5 0 * * 1",
    () => void runSnapshot(log),
    { timezone: env.GAME_TIMEZONE },
  );
  log.info({ tz: env.GAME_TIMEZONE }, "weekly snapshot: Mon 00:05 cron");
}
import { redis } from "../lib/redis.js";

const PRESENCE_ZSET = "presence:online";
/** Игрок считается онлайн, если был активен за последние 90 с (sync / клик). */
const PRESENCE_WINDOW_MS = 90_000;

export async function touchOnlinePresence(userId: string, now = Date.now()): Promise<void> {
  try {
    if (redis.status !== "ready") {
      await redis.connect();
    }
    const pipeline = redis.pipeline();
    pipeline.zadd(PRESENCE_ZSET, now, userId);
    pipeline.zremrangebyscore(PRESENCE_ZSET, 0, now - PRESENCE_WINDOW_MS);
    pipeline.expire(PRESENCE_ZSET, Math.ceil(PRESENCE_WINDOW_MS / 1000) + 30);
    await pipeline.exec();
  } catch {
    /* presence необязателен */
  }
}

export async function getOnlinePlayerCount(now = Date.now()): Promise<number> {
  try {
    if (redis.status !== "ready") {
      await redis.connect();
    }
    const min = now - PRESENCE_WINDOW_MS;
    await redis.zremrangebyscore(PRESENCE_ZSET, 0, min);
    return await redis.zcard(PRESENCE_ZSET);
  } catch {
    return 0;
  }
}
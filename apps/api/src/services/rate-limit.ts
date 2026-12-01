import { RATE_LIMIT_PER_MIN, RATE_LIMIT_PER_SEC } from "@tapforge/shared";
import { redis } from "../lib/redis.js";

export class RateLimitUnavailable extends Error {
  readonly name = "RateLimitUnavailable";
}

export async function allowClickBurst(userId: string, count: number): Promise<{
  allowed: number;
  rejected: number;
}> {
  const sec = Math.floor(Date.now() / 1000);
  const min = Math.floor(sec / 60);
  const secKey = `click:rl:${userId}:s:${sec}`;
  const minKey = `click:rl:${userId}:m:${min}`;

  let secUsed: number;
  let minUsed: number;
  try {
    secUsed = await redis.incrby(secKey, count);
    if (secUsed === count) await redis.expire(secKey, 2);
    minUsed = await redis.incrby(minKey, count);
    if (minUsed === count) await redis.expire(minKey, 70);
  } catch {
    throw new RateLimitUnavailable();
  }

  const secBefore = secUsed - count;
  const minBefore = minUsed - count;

  const secRoom = Math.max(0, RATE_LIMIT_PER_SEC - secBefore);
  const minRoom = Math.max(0, RATE_LIMIT_PER_MIN - minBefore);
  const allowed = Math.min(count, secRoom, minRoom);
  const rejected = count - allowed;

  if (rejected > 0) {
    await redis.decrby(secKey, rejected);
    await redis.decrby(minKey, rejected);
  }

  return { allowed, rejected };
}
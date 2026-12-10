import { Bot, type ApiClientOptions } from "grammy";
import { env } from "../config/env.js";
import { telegramFetch } from "./telegram-outbound.js";

const CLIENT_TIMEOUT_SEC = 90;

function clientOptions(): ApiClientOptions {
  return {
    timeoutSeconds: CLIENT_TIMEOUT_SEC,
    fetch: ((input: RequestInfo | URL, init?: RequestInit) =>
      telegramFetch(input as string | URL, init)) as unknown as typeof fetch,
  };
}

export function createBot(): Bot | null {
  if (!env.BOT_TOKEN) return null;
  return new Bot(env.BOT_TOKEN, { client: clientOptions() });
}
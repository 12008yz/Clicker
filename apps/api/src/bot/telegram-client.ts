import { Bot, type ApiClientOptions } from "grammy";
import { ProxyAgent, fetch as undiciFetch } from "undici";
import { env } from "../config/env.js";

const CLIENT_TIMEOUT_SEC = 90;

let proxyDispatcher: ProxyAgent | undefined;

function clientOptions(): ApiClientOptions {
  const proxy = env.TELEGRAM_PROXY?.trim();
  if (!proxy) {
    return { timeoutSeconds: CLIENT_TIMEOUT_SEC };
  }

  if (!proxyDispatcher) {
    proxyDispatcher = new ProxyAgent(proxy);
  }

  const dispatcher = proxyDispatcher;
  return {
    timeoutSeconds: CLIENT_TIMEOUT_SEC,
    fetch: ((input: RequestInfo | URL, init?: RequestInit) =>
      undiciFetch(input as string | URL, {
        ...(init as Record<string, unknown>),
        dispatcher,
      })) as unknown as typeof fetch,
  };
}

export function createBot(): Bot | null {
  if (!env.BOT_TOKEN) return null;
  return new Bot(env.BOT_TOKEN, { client: clientOptions() });
}
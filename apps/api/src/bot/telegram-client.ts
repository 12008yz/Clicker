import { Bot, type ApiClientOptions } from "grammy";
import { socksDispatcher } from "fetch-socks";
import { ProxyAgent, fetch as undiciFetch } from "undici";
import { env } from "../config/env.js";

const CLIENT_TIMEOUT_SEC = 90;

/** undici@6 vs fetch-socks’ undici peer — types differ, runtime is compatible. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let proxyDispatcher: any;

function isSocksProxyUrl(proxy: string): boolean {
  return /^socks[45](h)?:\/\//i.test(proxy);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function dispatcherForProxy(proxy: string): any {
  if (isSocksProxyUrl(proxy)) {
    const u = new URL(proxy);
    const type = u.protocol.toLowerCase().startsWith("socks4") ? 4 : 5;
    const port = u.port ? Number(u.port) : 1080;
    return socksDispatcher({
      type,
      host: u.hostname,
      port,
      ...(u.username
        ? {
            userId: decodeURIComponent(u.username),
            ...(u.password ? { password: decodeURIComponent(u.password) } : {}),
          }
        : {}),
    });
  }
  return new ProxyAgent(proxy);
}

function clientOptions(): ApiClientOptions {
  const proxy = env.TELEGRAM_PROXY?.trim();
  if (!proxy) {
    return { timeoutSeconds: CLIENT_TIMEOUT_SEC };
  }

  if (!proxyDispatcher) {
    proxyDispatcher = dispatcherForProxy(proxy);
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
import { Bot, type ApiClientOptions } from "grammy";
import { socksDispatcher } from "fetch-socks";
import { ProxyAgent, fetch as undiciFetch, setGlobalDispatcher } from "undici";
import { env } from "../config/env.js";

const CLIENT_TIMEOUT_SEC = 90;

let proxyInstalledFor: string | undefined;

function isSocksProxyUrl(proxy: string): boolean {
  return /^socks[45](h)?:\/\//i.test(proxy);
}

function installTelegramProxy(proxy: string): void {
  if (proxyInstalledFor === proxy) return;
  proxyInstalledFor = proxy;

  if (isSocksProxyUrl(proxy)) {
    const u = new URL(proxy);
    const type = u.protocol.toLowerCase().startsWith("socks4") ? 4 : 5;
    const port = u.port ? Number(u.port) : 1080;
    setGlobalDispatcher(
      socksDispatcher({
        type,
        host: u.hostname,
        port,
        ...(u.username
          ? {
              userId: decodeURIComponent(u.username),
              ...(u.password ? { password: decodeURIComponent(u.password) } : {}),
            }
          : {}),
      }),
    );
    return;
  }
  setGlobalDispatcher(new ProxyAgent(proxy));
}

function clientOptions(): ApiClientOptions {
  const proxy = env.TELEGRAM_PROXY?.trim();
  if (!proxy) {
    return { timeoutSeconds: CLIENT_TIMEOUT_SEC };
  }

  installTelegramProxy(proxy);

  return {
    timeoutSeconds: CLIENT_TIMEOUT_SEC,
    // Тот же undici, что и setGlobalDispatcher (fetch-socks требует undici ≥ 7).
    fetch: undiciFetch as unknown as typeof fetch,
  };
}

export function createBot(): Bot | null {
  if (!env.BOT_TOKEN) return null;
  return new Bot(env.BOT_TOKEN, { client: clientOptions() });
}
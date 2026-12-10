/**
 * Исходящие запросы к Bot API (как AiohttpSession(proxy=…) в pyBot).
 * Один SOCKS/HTTP прокси для getMe, createInvoiceLink и grammY.
 */
import { socksDispatcher } from "fetch-socks";
import { ProxyAgent, fetch as undiciFetch } from "undici";
import { env } from "../config/env.js";

let dispatcherFor: string | undefined;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let dispatcher: any;

function isSocksProxyUrl(proxy: string): boolean {
  return /^socks[45](h)?:\/\//i.test(proxy);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDispatcher(proxy: string): any {
  if (dispatcherFor === proxy && dispatcher) return dispatcher;
  dispatcherFor = proxy;
  if (isSocksProxyUrl(proxy)) {
    const u = new URL(proxy);
    const type = u.protocol.toLowerCase().startsWith("socks4") ? 4 : 5;
    const port = u.port ? Number(u.port) : 1080;
    dispatcher = socksDispatcher({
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
  } else {
    dispatcher = new ProxyAgent(proxy);
  }
  return dispatcher;
}

export function telegramDispatcher(): unknown {
  const proxy = env.TELEGRAM_PROXY?.trim();
  if (!proxy) return undefined;
  return resolveDispatcher(proxy);
}

/**
 * grammY passes an AbortSignal that undici rejects ("Expected signal … to be an
 * instance of AbortSignal"). That breaks answerPreCheckoutQuery → Stars hang on
 * «Подождите» and Telegram reports webhook 502.
 */
function initForUndici(init?: RequestInit): RequestInit {
  if (!init) return {};
  const { signal: _ignored, ...rest } = init;
  return rest;
}

export function telegramFetch(
  input: string | URL,
  init?: RequestInit,
): ReturnType<typeof undiciFetch> {
  const d = telegramDispatcher();
  return undiciFetch(input, {
    ...initForUndici(init),
    ...(d ? { dispatcher: d as never } : {}),
  } as Parameters<typeof undiciFetch>[1]);
}

type BotApiResponse<T> = { ok: boolean; result?: T; description?: string };

export async function telegramBotApi<T>(
  method: string,
  payload: Record<string, unknown>,
): Promise<T> {
  const token = env.BOT_TOKEN?.trim();
  if (!token) throw new Error("bot_not_configured");
  const res = await telegramFetch(
    `https://api.telegram.org/bot${token}/${method}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    },
  );
  const json = (await res.json()) as BotApiResponse<T>;
  if (!json.ok) {
    throw new Error(json.description ?? `telegram_${method}_failed`);
  }
  return json.result as T;
}

/** Stars (XTR) — как billing/pay.py stars_invoice_kwargs + create_invoice_link. */
export async function createStarsInvoiceLink(input: {
  title: string;
  description: string;
  payload: string;
  starsAmount: number;
  priceLabel?: string;
}): Promise<string> {
  const label = (input.priceLabel ?? input.title).slice(0, 32);
  return telegramBotApi<string>("createInvoiceLink", {
    title: input.title.slice(0, 32),
    description: input.description.slice(0, 255),
    payload: input.payload,
    provider_token: "",
    currency: "XTR",
    prices: [{ label, amount: input.starsAmount }],
  });
}
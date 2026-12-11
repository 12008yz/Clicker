import { InlineKeyboard, type InputFile } from "grammy";
import {
  createBot,
  formatTelegramApiError,
} from "../bot/telegram.js";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import {
  isHostedBroadcastMediaUrl,
  photoInputForTelegram,
  resolveBroadcastCardUrl,
} from "./admin-broadcast-media.js";

export type AdminMessageButton = {
  text: string;
  url?: string;
  webAppUrl?: string;
};

export type AdminMessageSendInput = {
  text: string;
  parseMode: "HTML" | "None";
  buttonRows?: AdminMessageButton[][];
  target: "all" | "user";
  userId?: string;
  telegramId?: string;
  dryRun: boolean;
  disableWebPagePreview?: boolean;
  photoUrl?: string;
};

export type AdminMessageSendResult = {
  dryRun: boolean;
  audience: number;
  sent: number;
  failed: number;
  failures: { telegramId: string; error: string }[];
  /** Массовая отправка ушла в фон — HTTP не ждёт все sendMessage. */
  queued?: boolean;
};

type DeliverPayload = Pick<
  AdminMessageSendInput,
  "text" | "parseMode" | "buttonRows" | "disableWebPagePreview" | "photoUrl"
>;

const CAPTION_MAX = 1024;

function telegramSendError(e: unknown): string {
  return formatTelegramApiError(e);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function botOrThrow() {
  const bot = createBot();
  if (!bot) throw new Error("bot_not_configured");
  return bot;
}

function shouldRetryPhotoWithUpload(errMsg: string): boolean {
  const m = errMsg.toLowerCase();
  return (
    m.includes("network request") ||
    m.includes("timeout") ||
    m.includes("failed to get http") ||
    m.includes("wrong type of the web page")
  );
}

async function sendPhotoToChat(
  bot: ReturnType<typeof createBot>,
  chatId: string,
  photoUrl: string,
  caption: string,
  parseMode: "HTML" | undefined,
  keyboard: InlineKeyboard | undefined,
  photoFileRef: { current?: InputFile },
): Promise<void> {
  if (!bot) throw new Error("bot_not_configured");

  const opts = {
    caption,
    parse_mode: parseMode,
    reply_markup: keyboard,
  };

  const tryTelegramUrlFetch =
    photoUrl.startsWith("https://") && !isHostedBroadcastMediaUrl(photoUrl);

  if (tryTelegramUrlFetch) {
    try {
      await bot.api.sendPhoto(chatId, photoUrl, opts);
      return;
    } catch (e) {
      const msg = telegramSendError(e);
      if (!shouldRetryPhotoWithUpload(msg)) throw e;
    }
  }

  if (!photoFileRef.current) {
    photoFileRef.current = await photoInputForTelegram(photoUrl);
  }
  await bot.api.sendPhoto(chatId, photoFileRef.current, opts);
}

export function buildInlineKeyboard(
  rows: AdminMessageButton[][] | undefined,
): InlineKeyboard | undefined {
  if (!rows?.length) return undefined;
  const kb = new InlineKeyboard();
  let firstRow = true;
  for (const row of rows) {
    if (!row.length) continue;
    if (!firstRow) kb.row();
    firstRow = false;
    for (const btn of row) {
      if (btn.webAppUrl) {
        kb.webApp(btn.text, btn.webAppUrl);
      } else if (btn.url) {
        kb.url(btn.text, btn.url);
      }
    }
  }
  return kb.inline_keyboard.length > 0 ? kb : undefined;
}

async function resolveRecipients(
  input: AdminMessageSendInput,
): Promise<bigint[]> {
  if (input.target === "user") {
    if (input.userId) {
      const user = await prisma.user.findUnique({
        where: { id: input.userId },
        select: { telegramId: true, bannedAt: true },
      });
      if (!user || user.bannedAt) return [];
      return [user.telegramId];
    }
    if (input.telegramId) {
      let tid: bigint;
      try {
        tid = BigInt(input.telegramId.trim());
      } catch {
        return [];
      }
      const user = await prisma.user.findUnique({
        where: { telegramId: tid },
        select: { telegramId: true, bannedAt: true },
      });
      if (!user || user.bannedAt) return [];
      return [user.telegramId];
    }
    return [];
  }

  const rows = await prisma.user.findMany({
    where: { bannedAt: null },
    select: { telegramId: true },
  });
  return rows.map((r) => r.telegramId);
}

/** Telegram id всех незабаненных — для рассылки с ПК (без исходящего с VPS). */
export async function listBroadcastRecipientTelegramIds(): Promise<{
  count: number;
  telegramIds: string[];
}> {
  const rows = await prisma.user.findMany({
    where: { bannedAt: null },
    select: { telegramId: true },
    orderBy: { createdAt: "asc" },
  });
  const telegramIds = rows.map((r) => r.telegramId.toString());
  return { count: telegramIds.length, telegramIds };
}

export async function getMessagingStats(): Promise<{
  totalUsers: number;
  activeUsers: number;
  webAppUrl: string;
  botConfigured: boolean;
  botApiReachable: boolean;
  botApiError: string | null;
  telegramProxyConfigured: boolean;
  botUsername: string | null;
  broadcastCardUrl: string | null;
}> {
  const probeTimeoutMs = 12_000;
  const [totalUsers, activeUsers, botProbe] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { bannedAt: null } }),
    (async () => {
      const { probeTelegramBotApi } = await import("../bot/telegram.js");
      if (!env.BOT_TOKEN) {
        return { ok: false as const, error: "bot_not_configured" };
      }
      return Promise.race([
        probeTelegramBotApi(),
        sleep(probeTimeoutMs).then(() => ({
          ok: false as const,
          error: "telegram_probe_timeout",
        })),
      ]);
    })(),
  ]);
  return {
    totalUsers,
    activeUsers,
    webAppUrl: env.WEBAPP_URL,
    botConfigured: Boolean(env.BOT_TOKEN),
    botApiReachable: botProbe.ok,
    botApiError: botProbe.ok ? null : (botProbe.error ?? "unknown"),
    telegramProxyConfigured: Boolean(env.TELEGRAM_PROXY?.trim()),
    botUsername: botProbe.botUsername ?? null,
    broadcastCardUrl: resolveBroadcastCardUrl(),
  };
}

export async function lookupUser(q: {
  userId?: string;
  telegramId?: string;
  username?: string;
}) {
  if (q.userId) {
    return prisma.user.findUnique({
      where: { id: q.userId },
      select: {
        id: true,
        telegramId: true,
        username: true,
        firstName: true,
        bannedAt: true,
      },
    });
  }
  if (q.telegramId) {
    try {
      return prisma.user.findUnique({
        where: { telegramId: BigInt(q.telegramId.trim()) },
        select: {
          id: true,
          telegramId: true,
          username: true,
          firstName: true,
          bannedAt: true,
        },
      });
    } catch {
      return null;
    }
  }
  if (q.username) {
    const name = q.username.replace(/^@/, "").trim();
    if (!name) return null;
    return prisma.user.findFirst({
      where: { username: { equals: name, mode: "insensitive" } },
      select: {
        id: true,
        telegramId: true,
        username: true,
        firstName: true,
        bannedAt: true,
      },
    });
  }
  return null;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Mini App не открывает tg://user?id= — только t.me/@username.
 * Шлём админу в личку с ботом HTML-упоминание; по тапу на имя открывается профиль.
 */
export async function sendPlayerContactCardToAdmin(
  adminUserId: string,
  target: { userId?: string; telegramId?: string },
): Promise<{ sent: true } | { error: string }> {
  if (!env.BOT_TOKEN) return { error: "bot_not_configured" };

  const admin = await prisma.user.findUnique({
    where: { id: adminUserId },
    select: { telegramId: true, bannedAt: true },
  });
  if (!admin || admin.bannedAt) return { error: "forbidden" };

  const player = await lookupUser(target);
  if (!player) return { error: "not_found" };

  const tgId = player.telegramId.toString();
  const label =
    player.firstName?.trim() ||
    (player.username ? `@${player.username.replace(/^@/, "")}` : "Игрок");
  const safeLabel = escapeHtml(label);
  const uname = player.username
    ? `@${escapeHtml(player.username.replace(/^@/, ""))}`
    : "нет @username";

  const text =
    `<b>Карточка игрока</b>\n\n` +
    `Профиль: <a href="tg://user?id=${tgId}">${safeLabel}</a>\n` +
    `Telegram ID: <code>${tgId}</code>\n` +
    `Username: ${uname}\n\n` +
    `<i>Нажми на синее имя выше — откроется профиль в Telegram.</i>`;

  const bot = botOrThrow();
  try {
    await bot.api.sendMessage(admin.telegramId.toString(), text, {
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
    });
    return { sent: true };
  } catch (e) {
    return { error: telegramSendError(e) };
  }
}

export async function sendAdminBroadcast(
  input: AdminMessageSendInput,
): Promise<AdminMessageSendResult | { error: string }> {
  if (!env.BOT_TOKEN) return { error: "bot_not_configured" };

  const recipients = await resolveRecipients(input);
  const audience = recipients.length;
  if (audience === 0) return { error: "no_recipients" };

  if (input.dryRun) {
    return {
      dryRun: true,
      audience,
      sent: 0,
      failed: 0,
      failures: [],
    };
  }

  const payload: DeliverPayload = {
    text: input.text,
    parseMode: input.parseMode,
    buttonRows: input.buttonRows,
    disableWebPagePreview: input.disableWebPagePreview,
    photoUrl: input.photoUrl,
  };

  if (recipients.length > 1) {
    const ids = [...recipients];
    void deliverBroadcast(payload, ids).catch((e) => {
      console.error("[admin-messaging] background broadcast failed", e);
    });
    return {
      dryRun: false,
      audience,
      sent: 0,
      failed: 0,
      failures: [],
      queued: true,
    };
  }

  const result = await deliverBroadcast(payload, recipients);
  return {
    dryRun: false,
    audience,
    ...result,
  };
}

async function deliverBroadcast(
  payload: DeliverPayload,
  recipients: bigint[],
): Promise<Pick<AdminMessageSendResult, "sent" | "failed" | "failures">> {
  const bot = botOrThrow();
  const keyboard = buildInlineKeyboard(payload.buttonRows);
  const failures: { telegramId: string; error: string }[] = [];
  let sent = 0;

  const parseMode = payload.parseMode === "HTML" ? "HTML" : undefined;

  const photoFileRef: { current?: InputFile } = {};
  const photoUrl = payload.photoUrl;

  for (const telegramId of recipients) {
    const chatId = telegramId.toString();
    try {
      if (photoUrl) {
        let caption = payload.text;
        if (caption.length > CAPTION_MAX) {
          caption = `${caption.slice(0, CAPTION_MAX - 1)}…`;
        }
        await sendPhotoToChat(
          bot,
          chatId,
          photoUrl,
          caption,
          parseMode,
          keyboard,
          photoFileRef,
        );
      } else {
        await bot.api.sendMessage(chatId, payload.text, {
          parse_mode: parseMode,
          reply_markup: keyboard,
          link_preview_options: payload.disableWebPagePreview
            ? { is_disabled: true }
            : undefined,
        });
      }
      sent += 1;
    } catch (e) {
      failures.push({ telegramId: chatId, error: telegramSendError(e) });
    }
    await sleep(45);
  }

  return {
    sent,
    failed: failures.length,
    failures: failures.slice(0, 50),
  };
}
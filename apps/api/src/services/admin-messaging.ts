import { Bot, InlineKeyboard } from "grammy";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";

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
};

export type AdminMessageSendResult = {
  dryRun: boolean;
  audience: number;
  sent: number;
  failed: number;
  failures: { telegramId: string; error: string }[];
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function botOrThrow(): Bot {
  if (!env.BOT_TOKEN) throw new Error("bot_not_configured");
  return new Bot(env.BOT_TOKEN);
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

export async function getMessagingStats(): Promise<{
  totalUsers: number;
  activeUsers: number;
  webAppUrl: string;
  botConfigured: boolean;
}> {
  const [totalUsers, activeUsers] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { bannedAt: null } }),
  ]);
  return {
    totalUsers,
    activeUsers,
    webAppUrl: env.WEBAPP_URL,
    botConfigured: Boolean(env.BOT_TOKEN),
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

  const bot = botOrThrow();
  const keyboard = buildInlineKeyboard(input.buttonRows);
  const failures: { telegramId: string; error: string }[] = [];
  let sent = 0;

  for (const telegramId of recipients) {
    const chatId = telegramId.toString();
    try {
      await bot.api.sendMessage(chatId, input.text, {
        parse_mode: input.parseMode === "HTML" ? "HTML" : undefined,
        reply_markup: keyboard,
        link_preview_options: input.disableWebPagePreview
          ? { is_disabled: true }
          : undefined,
      });
      sent += 1;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "send_failed";
      failures.push({ telegramId: chatId, error: msg });
    }
    await sleep(45);
  }

  return {
    dryRun: false,
    audience,
    sent,
    failed: failures.length,
    failures: failures.slice(0, 50),
  };
}
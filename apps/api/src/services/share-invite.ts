import { APP_NAME, type ShareInvitePreparedResponse } from "@tapforge/shared";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";
import { getReferralLink } from "./referral.js";

type PreparedInlineMessage = {
  id: string;
  expiration_date?: number;
};

async function telegramBotCall<T>(
  method: string,
  body: Record<string, unknown>,
): Promise<T> {
  const token = env.BOT_TOKEN;
  if (!token) {
    throw new ShareInviteConfigError("bot_unavailable", "BOT_TOKEN не настроен.");
  }
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json()) as {
    ok: boolean;
    result?: T;
    description?: string;
  };
  if (!json.ok || json.result === undefined) {
    throw new ShareInviteConfigError(
      "telegram_prepared_failed",
      json.description ?? "Ошибка Telegram Bot API.",
    );
  }
  return json.result;
}

const SHARE_HINT =
  "Отправь карточку в чат — друг откроет игру по твоей ссылке. Бонус за активность друга — в разделе «Пригласить».";

function resolveBannerUrl(): string | null {
  if (env.SHARE_BANNER_URL) return env.SHARE_BANNER_URL;
  const base = env.WEBAPP_URL.replace(/\/$/, "");
  if (!base.startsWith("https://")) return null;
  return `${base}/share-banner.jpg`;
}

export async function createInvitePreparedMessage(
  userId: string,
): Promise<ShareInvitePreparedResponse> {
  const bannerUrl = resolveBannerUrl();
  if (!bannerUrl) {
    throw new ShareInviteConfigError(
      "share_banner_unconfigured",
      "Задай SHARE_BANNER_URL (HTTPS) или положи share-banner.jpg в статику Mini App.",
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { telegramId: true },
  });
  if (!user) {
    throw new ShareInviteConfigError("user_not_found", "Пользователь не найден.");
  }

  const { webAppUrl } = await getReferralLink(userId);
  const caption =
    `🎁 <b>${APP_NAME}</b> — кликай, качай уровень, награды за активность.\n` +
    `👇 Жми «Играть»`;

  const result = {
    type: "photo" as const,
    id: `invite_${userId}_${Date.now()}`,
    photo_url: bannerUrl,
    thumbnail_url: bannerUrl,
    photo_width: 1080,
    photo_height: 1080,
    caption,
    parse_mode: "HTML" as const,
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: "Играть",
            web_app: { url: webAppUrl },
          },
        ],
      ],
    },
  };

  const prepared = await telegramBotCall<PreparedInlineMessage>(
    "savePreparedInlineMessage",
    {
      user_id: Number(user.telegramId),
      result,
      allow_user_chats: true,
      allow_bot_chats: false,
      allow_group_chats: true,
      allow_channel_chats: false,
    },
  );

  return {
    preparedMessageId: prepared.id,
    expiresAt: prepared.expiration_date ?? null,
    hint: SHARE_HINT,
  };
}

export class ShareInviteConfigError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ShareInviteConfigError";
  }
}

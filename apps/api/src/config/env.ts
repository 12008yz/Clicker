import { config as loadDotenv } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

function loadRootEnv(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(here, "../../../../.env"),
    resolve(process.cwd(), ".env"),
    resolve(process.cwd(), "../../.env"),
  ];
  const envPath = candidates.find((p) => existsSync(p));
  if (envPath) {
    loadDotenv({ path: envPath });
  }
}

loadRootEnv();

const emptyToUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

/** Trim + снять кавычки вокруг значения из .env */
const envSecret = (v: unknown) => {
  if (typeof v !== "string") return undefined;
  let t = v.trim();
  if (
    t.length >= 2 &&
    ((t.startsWith('"') && t.endsWith('"')) ||
      (t.startsWith("'") && t.endsWith("'")))
  ) {
    t = t.slice(1, -1).trim();
  }
  return t === "" ? undefined : t;
};

const envSchema = z.object({
  BOT_TOKEN: z.preprocess(envSecret, z.string().min(1).optional()),
  /** HTTP(S) или socks5://… — исходящие запросы к api.telegram.org (VPS без прямого доступа). */
  TELEGRAM_PROXY: z.preprocess(envSecret, z.string().min(1).optional()),
  BOT_USERNAME: z.preprocess(emptyToUndef, z.string().min(1).optional()),
  BOT_SECRET_TOKEN: z.preprocess(emptyToUndef, z.string().min(1).optional()),
  WEBAPP_URL: z.string().url().default("http://localhost:5173"),
  PUBLIC_API_URL: z.string().url().default("http://localhost:3000"),
  TELEGRAM_WEBHOOK_PATH: z.string().default("/webhook/telegram"),
  USE_POLLING: z.preprocess(
    (v) => v === "1" || v === "true" || v === true,
    z.boolean().default(false),
  ),
  PORT: z.coerce.number().default(3000),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  JWT_SECRET: z.string().min(8),
  JWT_TTL_SEC: z.coerce.number().default(86400),
  DEV_ALLOW_MOCK_AUTH: z.preprocess(
    (v) => v === "1" || v === "true" || v === true,
    z.boolean().default(false),
  ),
  LOG_LEVEL: z.string().default("info"),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  GAME_TIMEZONE: z.string().default("Europe/Moscow"),
  STAGE_WEEK_SECONDS: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().int().positive().optional(),
  ),
  STAGE_SEASON_SECONDS: z.preprocess(
    (v) => (v === "" || v == null ? undefined : Number(v)),
    z.number().int().positive().optional(),
  ),
  ADMIN_USER: z.string().min(1).default("admin"),
  ADMIN_PASS: z.string().min(1).default("change-me"),
  ADMIN_IP_ALLOWLIST: z.preprocess(emptyToUndef, z.string().optional()),
  /** Telegram user id через запятую — вкладка «Рассылка» в Mini App. */
  ADMIN_TELEGRAM_IDS: z.preprocess(emptyToUndef, z.string().optional()),
  BROADCAST_CARD_URL: z.preprocess(emptyToUndef, z.string().url().optional()),
  /** Локальный файл карточки на VPS (надёжнее URL для sendPhoto). */
  BROADCAST_CARD_FILE: z.preprocess(emptyToUndef, z.string().optional()),
  BROADCAST_UPLOAD_DIR: z.preprocess(emptyToUndef, z.string().optional()),
  SUPPORT_CONTACT: z.preprocess(emptyToUndef, z.string().optional()),
  /** HTTPS-картинка для shareMessage и постов в канал (например WEBAPP_URL/share-banner.jpg). */
  SHARE_BANNER_URL: z.preprocess(emptyToUndef, z.string().url().optional()),
  /** Превью ≤320×320 для shareMessage (по умолчанию WEBAPP_URL/share-banner-thumb.jpg). */
  SHARE_BANNER_THUMB_URL: z.preprocess(emptyToUndef, z.string().url().optional()),
});

export type Env = z.infer<typeof envSchema>;

export const env: Env = envSchema.parse(process.env);

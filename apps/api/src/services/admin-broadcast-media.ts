import { createHash, randomBytes } from "node:crypto";
import { access } from "node:fs/promises";
import { constants as fsConstants } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { InputFile } from "grammy";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "../config/env.js";

const apiRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const defaultUploadDir = join(apiRoot, "data", "broadcast-uploads");

const DATA_URL_RE =
  /^data:(image\/(?:jpeg|png|webp));base64,([a-zA-Z0-9+/=\r\n]+)$/i;

const EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

function uploadDir(): string {
  return env.BROADCAST_UPLOAD_DIR?.trim() || defaultUploadDir;
}

/** Карточка в статике Mini App (`apps/web/public/broadcast-card.jpg`). */
export function resolveBroadcastCardUrl(): string | null {
  if (env.BROADCAST_CARD_URL) return env.BROADCAST_CARD_URL;
  const base = env.WEBAPP_URL.replace(/\/$/, "");
  if (base.startsWith("https://")) return `${base}/broadcast-card.jpg`;
  if (
    env.DEV_ALLOW_MOCK_AUTH &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(base)
  ) {
    return `${base}/broadcast-card.jpg`;
  }
  return null;
}

export function publicMediaUrl(filename: string): string {
  const base = env.PUBLIC_API_URL.replace(/\/$/, "");
  return `${base}/broadcast-media/${filename}`;
}

/** Загруженное админом фото — шлём байтами с диска, а не URL (иначе Telegram может взять не тот кеш). */
export function isHostedBroadcastMediaUrl(photoUrl: string): boolean {
  const apiBase = env.PUBLIC_API_URL.replace(/\/$/, "");
  return photoUrl.startsWith(`${apiBase}/broadcast-media/`);
}

export async function saveBroadcastUpload(
  dataUrl: string,
): Promise<{ url: string; filename: string }> {
  const m = DATA_URL_RE.exec(dataUrl.trim());
  if (!m) throw new Error("invalid_image_data");

  const mime = m[1].toLowerCase();
  const raw = m[2].replace(/\s/g, "");
  const buf = Buffer.from(raw, "base64");
  if (buf.length < 64) throw new Error("image_too_small");
  if (buf.length > 4 * 1024 * 1024) throw new Error("image_too_large");

  const hash = createHash("sha256").update(buf).digest("hex").slice(0, 12);
  const ext = EXT[mime] ?? ".jpg";
  const filename = `${Date.now()}-${randomBytes(4).toString("hex")}-${hash}${ext}`;
  const dir = uploadDir();
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, filename), buf);

  return { url: publicMediaUrl(filename), filename };
}

/** Файл для sendPhoto — с диска или скачанный, чтобы Telegram не тянул URL сам. */
export async function photoInputForTelegram(photoUrl: string): Promise<InputFile> {
  const apiBase = env.PUBLIC_API_URL.replace(/\/$/, "");
  const mediaPrefix = `${apiBase}/broadcast-media/`;
  if (photoUrl.startsWith(mediaPrefix)) {
    const filename = photoUrl.slice(mediaPrefix.length);
    const local = await readBroadcastMedia(filename);
    if (local) return new InputFile(local.buf, filename);
    throw new Error("upload_not_found");
  }

  const cardUrl = resolveBroadcastCardUrl();
  const cardFile = env.BROADCAST_CARD_FILE?.trim();
  if (cardFile && cardUrl && photoUrl === cardUrl) {
    try {
      await access(cardFile, fsConstants.R_OK);
      return new InputFile(cardFile);
    } catch {
      /* fallback fetch */
    }
  }

  const res = await fetch(photoUrl, {
    redirect: "follow",
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    throw new Error(`photo_http_${res.status}`);
  }
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.startsWith("image/")) {
    throw new Error(`photo_not_image:${contentType || "unknown"}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  return new InputFile(buf, "broadcast.jpg");
}

export async function readBroadcastMedia(
  filename: string,
): Promise<{ buf: Buffer; contentType: string } | null> {
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return null;
  const ext = filename.slice(filename.lastIndexOf(".")).toLowerCase();
  const types: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
  };
  const contentType = types[ext];
  if (!contentType) return null;
  try {
    const buf = await readFile(join(uploadDir(), filename));
    return { buf, contentType };
  } catch {
    return null;
  }
}
import { z } from "zod";

const messageButtonSchema = z
  .object({
    text: z.string().min(1).max(64),
    url: z.string().url().optional(),
    webAppUrl: z.string().url().optional(),
  })
  .refine((b) => Boolean(b.url) !== Boolean(b.webAppUrl), {
    message: "exactly one of url or webAppUrl",
  });

export const messageSendBodySchema = z.object({
  text: z.string().min(1).max(4096),
  parseMode: z.enum(["HTML", "None"]).default("HTML"),
  buttonRows: z.array(z.array(messageButtonSchema)).max(8).optional(),
  photoUrl: z.string().url().optional(),
  target: z.enum(["all", "user"]),
  userId: z.string().min(1).optional(),
  telegramId: z.string().min(1).optional(),
  dryRun: z.boolean().default(false),
  disableWebPagePreview: z.boolean().optional(),
});

export const broadcastUploadBodySchema = z.object({
  dataUrl: z.string().min(32).max(6_000_000),
});
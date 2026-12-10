import type { LootVoucherId } from "./loot.js";

export type AdminVoucherQueueItem = {
  winId: string;
  createdAt: string;
  source: string;
  sourceLabel: string;
  rewardTitle: string;
  voucherId: LootVoucherId;
  userId: string;
  telegramId: string;
  username: string | null;
  firstName: string | null;
};

export type AdminVoucherQueueResponse = {
  items: AdminVoucherQueueItem[];
  /** Всего в очереди (без учёта лимита выдачи в ответе). */
  total: number;
  /** true, если в ответе не все строки — обнови или сузь фильтр. */
  truncated: boolean;
};

export type AdminVoucherFulfillResponse = { ok: true };
import type { AdminVoucherQueueResponse } from "@tapforge/shared";
import { lootWinSourceLabel, type LootVoucherId } from "@tapforge/shared";
import { prisma } from "../lib/prisma.js";

const QUEUE_LIMIT = 300;

const ELIGIBLE_USER = {
  bannedAt: null,
  fraudSuspect: false,
} as const;

export async function listAdminVoucherQueue(): Promise<AdminVoucherQueueResponse> {
  const where = {
    rewardKind: "voucher",
    voucherId: { not: null },
    voucherFulfilledAt: null,
    user: ELIGIBLE_USER,
  };

  const [total, rows] = await Promise.all([
    prisma.lootWin.count({ where }),
    prisma.lootWin.findMany({
      where,
      orderBy: { createdAt: "asc" },
      take: QUEUE_LIMIT,
      select: {
        id: true,
        createdAt: true,
        source: true,
        rewardTitle: true,
        voucherId: true,
        user: {
          select: {
            id: true,
            telegramId: true,
            username: true,
            firstName: true,
          },
        },
      },
    }),
  ]);

  return {
    total,
    truncated: total > rows.length,
    items: rows.map((r) => ({
      winId: r.id,
      createdAt: r.createdAt.toISOString(),
      source: r.source,
      sourceLabel: lootWinSourceLabel(r.source),
      rewardTitle: r.rewardTitle,
      voucherId: r.voucherId as LootVoucherId,
      userId: r.user.id,
      telegramId: r.user.telegramId.toString(),
      username: r.user.username,
      firstName: r.user.firstName,
    })),
  };
}

export async function fulfillAdminVoucherWin(
  winId: string,
): Promise<{ ok: true } | { ok: false; reason: "not_found" | "already" }> {
  const row = await prisma.lootWin.findUnique({
    where: { id: winId },
    select: {
      id: true,
      rewardKind: true,
      voucherId: true,
      voucherFulfilledAt: true,
      user: { select: { bannedAt: true, fraudSuspect: true } },
    },
  });
  if (
    !row ||
    row.rewardKind !== "voucher" ||
    row.voucherId == null ||
    row.user.bannedAt != null ||
    row.user.fraudSuspect
  ) {
    return { ok: false, reason: "not_found" };
  }
  if (row.voucherFulfilledAt != null) {
    return { ok: false, reason: "already" };
  }
  await prisma.lootWin.update({
    where: { id: winId },
    data: { voucherFulfilledAt: new Date() },
  });
  return { ok: true };
}
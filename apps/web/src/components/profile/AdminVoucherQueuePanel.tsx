import { useCallback, useEffect, useMemo, useState } from "react";
import type { AdminVoucherQueueItem, LootVoucherId } from "@tapforge/shared";
import { lootVoucherWithdrawLabel } from "@tapforge/shared";
import { fetchAdminVoucherQueue } from "../../api";
import "./AdminVoucherQueuePanel.css";

type Props = {
  token: string;
};

const FILTER_ALL = "all" as const;

type VoucherFilter = typeof FILTER_ALL | LootVoucherId;

function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString("ru-RU", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function telegramProfileUrl(row: AdminVoucherQueueItem): string {
  if (row.username) {
    return `https://t.me/${row.username.replace(/^@/, "")}`;
  }
  return `tg://user?id=${row.telegramId}`;
}

function openTelegramProfile(row: AdminVoucherQueueItem): void {
  const url = telegramProfileUrl(row);
  const tg = window.Telegram?.WebApp;
  if (tg?.openTelegramLink && (url.startsWith("https://t.me/") || url.startsWith("tg://"))) {
    tg.openTelegramLink(url);
    return;
  }
  if (url.startsWith("https://")) {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function AdminVoucherQueuePanel({ token }: Props) {
  const [items, setItems] = useState<AdminVoucherQueueItem[]>([]);
  const [total, setTotal] = useState(0);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<VoucherFilter>(FILTER_ALL);
  const [copyHint, setCopyHint] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    void fetchAdminVoucherQueue(token)
      .then((data) => {
        setItems(data.items);
        setTotal(data.total);
        setTruncated(data.truncated);
      })
      .catch(() => setError("Не удалось загрузить очередь."))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (filter === FILTER_ALL) return items;
    return items.filter((i) => i.voucherId === filter);
  }, [filter, items]);

  const counts = useMemo(() => {
    const map: Partial<Record<LootVoucherId, number>> = {};
    for (const i of items) {
      map[i.voucherId] = (map[i.voucherId] ?? 0) + 1;
    }
    return map;
  }, [items]);

  const onCopy = async (hintKey: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyHint(hintKey);
      window.setTimeout(() => setCopyHint(null), 1600);
    } catch {
      setCopyHint("copy_failed");
    }
  };

  return (
    <div className="admin-vouchers">
      <p className="admin-vouchers__lead muted small">
        Игроки с правом на подарок (без бана и fraud). Для подарков в Telegram
        удобен <strong>@username</strong>; если его нет — Telegram ID. GRAM на
        кошелёк — только по TON-адресу (напиши в личку через «Открыть в
        Telegram»).
      </p>

      <div className="admin-vouchers__meta">
        <span className="admin-vouchers__count">
          В очереди: <strong>{total}</strong>
          {truncated ? " (показаны первые по дате)" : null}
        </span>
        <button
          type="button"
          className="admin-vouchers__refresh"
          disabled={loading}
          onClick={load}
        >
          {loading ? "…" : "Обновить"}
        </button>
      </div>

      <div className="admin-vouchers__filters" role="group" aria-label="Тип приза">
        <button
          type="button"
          className={`admin-vouchers__filter${filter === FILTER_ALL ? " is-on" : ""}`}
          onClick={() => setFilter(FILTER_ALL)}
        >
          Все ({items.length})
        </button>
        {(
          [
            "gram_voucher",
            "stars_voucher",
            "gift_voucher",
            "premium_voucher",
          ] as LootVoucherId[]
        ).map((id) => (
          <button
            key={id}
            type="button"
            className={`admin-vouchers__filter${filter === id ? " is-on" : ""}`}
            onClick={() => setFilter(id)}
          >
            {lootVoucherWithdrawLabel(id).replace(/^Вывести /, "")}
            {counts[id] != null ? ` (${counts[id]})` : ""}
          </button>
        ))}
      </div>

      {error ? (
        <p className="error small admin-vouchers__error">{error}</p>
      ) : null}

      {loading && items.length === 0 ? (
        <div className="admin-vouchers__skel" aria-hidden />
      ) : null}

      {!loading && !error && filtered.length === 0 ? (
        <p className="muted small">Сейчас нет подарков к выдаче.</p>
      ) : null}

      <ul className="admin-vouchers__list">
        {filtered.map((row) => {
          const usernameKey = `at:${row.winId}`;
          const idKey = `id:${row.winId}`;
          const atCopy = row.username ? `@${row.username.replace(/^@/, "")}` : null;

          return (
            <li key={row.winId} className="admin-vouchers__row">
              <div className="admin-vouchers__row-head">
                <span className="admin-vouchers__prize">{row.rewardTitle}</span>
                <span className="admin-vouchers__when muted small">
                  {formatWhen(row.createdAt)}
                </span>
              </div>
              <p className="admin-vouchers__source muted small">
                {row.sourceLabel} · {lootVoucherWithdrawLabel(row.voucherId)}
              </p>

              <div className="admin-vouchers__identity">
                <p className="admin-vouchers__line">
                  <span className="admin-vouchers__label muted small">Имя</span>
                  <span>{row.firstName?.trim() || "—"}</span>
                </p>
                <p className="admin-vouchers__line">
                  <span className="admin-vouchers__label muted small">Username</span>
                  {row.username ? (
                    <code className="admin-vouchers__at">@{row.username.replace(/^@/, "")}</code>
                  ) : (
                    <span className="muted small">нет @username</span>
                  )}
                </p>
                <p className="admin-vouchers__line">
                  <span className="admin-vouchers__label muted small">Telegram ID</span>
                  <code className="admin-vouchers__tg-id">{row.telegramId}</code>
                </p>
              </div>

              <div className="admin-vouchers__actions">
                {atCopy ? (
                  <button
                    type="button"
                    className="admin-vouchers__btn"
                    onClick={() => void onCopy(usernameKey, atCopy)}
                  >
                    {copyHint === usernameKey ? "Скопировано @" : "Копировать @"}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="admin-vouchers__btn"
                  onClick={() => void onCopy(idKey, row.telegramId)}
                >
                  {copyHint === idKey ? "ID скопирован" : "Копировать ID"}
                </button>
                <button
                  type="button"
                  className="admin-vouchers__btn admin-vouchers__btn--primary"
                  onClick={() => openTelegramProfile(row)}
                >
                  Открыть в Telegram
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {copyHint === "copy_failed" ? (
        <p className="error small">Не удалось скопировать — выдели текст вручную.</p>
      ) : null}
    </div>
  );
}
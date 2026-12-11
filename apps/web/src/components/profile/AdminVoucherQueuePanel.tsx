import { useCallback, useEffect, useMemo, useState } from "react";
import type { AdminVoucherQueueItem, LootVoucherId } from "@tapforge/shared";
import { lootVoucherWithdrawLabel } from "@tapforge/shared";
import {
  fetchAdminVoucherQueue,
  fulfillAdminVoucher,
  sendAdminPlayerContact,
} from "../../api";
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

async function openTelegramProfile(
  token: string,
  row: AdminVoucherQueueItem,
  onNoUsername: (msg: string | null) => void,
): Promise<void> {
  const tg = window.Telegram?.WebApp;
  const cleanUser = row.username?.replace(/^@/, "").trim();

  if (cleanUser) {
    const url = `https://t.me/${cleanUser}`;
    try {
      tg?.openTelegramLink?.(url);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
    return;
  }

  onNoUsername("Отправляем карточку в чат с ботом…");
  try {
    await sendAdminPlayerContact(token, { telegramId: row.telegramId });
    onNoUsername(null);
    const hint =
      "В личке с ботом появилось сообщение — нажми на имя игрока, откроется профиль.";
    if (tg?.showPopup) {
      tg.showPopup(
        {
          title: "Открой чат с ботом",
          message: hint,
          buttons: [{ type: "close", id: "ok" }],
        },
        () => {
          tg.close?.();
        },
      );
    } else if (tg?.showAlert) {
      tg.showAlert(hint, () => {
        tg.close?.();
      });
    } else {
      onNoUsername(hint);
    }
  } catch {
    onNoUsername(
      "Не удалось отправить карточку. Скопируй Telegram ID и найди игрока через бота вручную.",
    );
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
  const [fulfillingId, setFulfillingId] = useState<string | null>(null);
  const [fulfillError, setFulfillError] = useState<string | null>(null);
  const [contactHint, setContactHint] = useState<string | null>(null);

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

  const removeFromQueue = (winId: string) => {
    setItems((prev) => prev.filter((i) => i.winId !== winId));
    setTotal((n) => Math.max(0, n - 1));
  };

  const onFulfill = async (
    winId: string,
    checkbox?: HTMLInputElement | null,
  ) => {
    if (fulfillingId != null) return;
    setFulfillError(null);
    setFulfillingId(winId);
    try {
      await fulfillAdminVoucher(token, winId);
      removeFromQueue(winId);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      if (code === "already_fulfilled") {
        removeFromQueue(winId);
      } else {
        if (checkbox) checkbox.checked = false;
        setFulfillError(
          "Не удалось отметить выдачу. Обнови список и попробуй снова.",
        );
      }
    } finally {
      setFulfillingId(null);
    }
  };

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
        Игроки с правом на подарок (без бана и fraud). Если есть{" "}
        <strong>@username</strong> — профиль откроется сразу. Без @ бот пришлёт
        тебе в личку карточку: <strong>нажми на имя в том сообщении</strong> (из
        мини-приложения по ID профиль не открыть). GRAM — по TON в личке.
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
            "nft_voucher",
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

              <button
                type="button"
                className="admin-vouchers__profile-card"
                onClick={() =>
                  void openTelegramProfile(token, row, setContactHint)
                }
              >
                <span className="admin-vouchers__profile-kicker muted small">
                  Профиль в Telegram
                </span>
                <span className="admin-vouchers__profile-name">
                  {row.firstName?.trim() || "Игрок"}
                  {atCopy ? (
                    <span className="admin-vouchers__profile-at"> {atCopy}</span>
                  ) : null}
                </span>
                <span className="admin-vouchers__profile-hint muted small">
                  {atCopy
                    ? "Нажми — откроется чат / профиль"
                    : "Нет @ · пришлём ссылку в чат с ботом"}
                </span>
                <span className="admin-vouchers__profile-arrow" aria-hidden>
                  →
                </span>
              </button>

              <p className="admin-vouchers__line admin-vouchers__line--id">
                <span className="admin-vouchers__label muted small">Telegram ID</span>
                <code className="admin-vouchers__tg-id">{row.telegramId}</code>
              </p>

              <label className="admin-vouchers__fulfill">
                <input
                  type="checkbox"
                  className="admin-vouchers__fulfill-input"
                  disabled={fulfillingId === row.winId}
                  onChange={(e) => {
                    if (e.target.checked) {
                      void onFulfill(row.winId, e.target);
                    }
                  }}
                />
                <span className="admin-vouchers__fulfill-text">
                  {fulfillingId === row.winId
                    ? "Сохраняем…"
                    : "Подарок выдан"}
                </span>
              </label>

              <div className="admin-vouchers__actions">
                {atCopy ? (
                  <button
                    type="button"
                    className="admin-vouchers__btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onCopy(usernameKey, atCopy);
                    }}
                  >
                    {copyHint === usernameKey ? "Скопировано @" : "Копировать @"}
                  </button>
                ) : null}
                <button
                  type="button"
                  className="admin-vouchers__btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    void onCopy(idKey, row.telegramId);
                  }}
                >
                  {copyHint === idKey ? "ID скопирован" : "Копировать ID"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {copyHint === "copy_failed" ? (
        <p className="error small">Не удалось скопировать — выдели текст вручную.</p>
      ) : null}
      {contactHint ? (
        <p className="muted small admin-vouchers__contact-hint">{contactHint}</p>
      ) : null}
      {fulfillError ? (
        <p className="error small admin-vouchers__error">{fulfillError}</p>
      ) : null}
    </div>
  );
}
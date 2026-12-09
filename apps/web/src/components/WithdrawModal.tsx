import { useCallback, useEffect, useState } from "react";
import type { LootWinRecord } from "@tapforge/shared";
import {
  isLootRewardWithdrawable,
  lootWithdrawUi,
  lootWinSourceLabel,
  lootWinToReward,
} from "@tapforge/shared";
import { fetchLootWins } from "../api";
import { isWithdrawStubbed, markWithdrawStubbed } from "../lib/withdrawStub";
import { LootRewardGlyph } from "./LootRewardGlyph";
import "./WithdrawModal.css";

type Props = {
  token: string;
  onClose: () => void;
};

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

export function WithdrawModal({ token, onClose }: Props) {
  const [wins, setWins] = useState<LootWinRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [stubbed, setStubbed] = useState<Record<string, true>>({});

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    void fetchLootWins(token)
      .then((data) => {
        const withdrawable = data.wins.filter((w) =>
          isLootRewardWithdrawable(lootWinToReward(w)),
        );
        setWins(withdrawable);
        const map: Record<string, true> = {};
        for (const w of withdrawable) {
          if (isWithdrawStubbed(w.id)) map[w.id] = true;
        }
        setStubbed(map);
      })
      .catch(() => setError("load_failed"))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const onWithdraw = (win: LootWinRecord) => {
    if (stubbed[win.id] || pendingId !== null) return;
    setPendingId(win.id);
    window.setTimeout(() => {
      markWithdrawStubbed(win.id);
      setStubbed((prev) => ({ ...prev, [win.id]: true }));
      setPendingId(null);
    }, 650);
  };

  return (
    <div
      className="withdraw-modal-backdrop"
      role="dialog"
      aria-modal
      aria-label="Вывод призов"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="withdraw-modal-sheet">
        <header className="withdraw-modal__head">
          <h2 className="screen-title withdraw-modal__title">Вывод</h2>
          <button
            type="button"
            className="withdraw-modal__close"
            aria-label="Закрыть"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <p className="withdraw-modal__lead muted small">
          Только подарки, Stars, GRAM, NFT и другие не-монетные призы. Золото не
          выводится — оно уже в балансе. Реальные выплаты в Telegram — обычно
          быстро, максимум 12 часов.
        </p>

        <div className="withdraw-modal__body">
          {loading && (
            <div className="withdraw-modal__skel" aria-hidden />
          )}
          {error && (
            <p className="error withdraw-modal__error">
              Не удалось загрузить список.{" "}
              <button type="button" className="withdraw-modal__retry" onClick={load}>
                Повторить
              </button>
            </p>
          )}
          {!loading && !error && wins.length === 0 && (
            <p className="muted small withdraw-modal__empty">
              Пока нет подарков или NFT для вывода. Они выпадают в колесе и
              сундуках.
            </p>
          )}
          {!loading && !error && wins.length > 0 && (
            <ul className="withdraw-modal__list">
              {wins.map((win) => {
                const reward = lootWinToReward(win);
                const ui = lootWithdrawUi(reward);
                const done = Boolean(stubbed[win.id]);
                const pending = pendingId === win.id;
                return (
                  <li key={win.id} className="withdraw-row">
                    <span className="withdraw-row__glyph" aria-hidden>
                      <LootRewardGlyph reward={reward} size="sm" />
                    </span>
                    <div className="withdraw-row__body">
                      <span className="withdraw-row__title">{win.rewardTitle}</span>
                      <span className="withdraw-row__meta muted small">
                        {lootWinSourceLabel(win.source)} · {formatWhen(win.createdAt)}
                      </span>
                      {done && (
                        <p className="withdraw-row__note" role="status">
                          {ui.stubMessage}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      className={`withdraw-row__btn${done ? " withdraw-row__btn--done" : ""}`}
                      disabled={done || pendingId !== null}
                      onClick={() => onWithdraw(win)}
                    >
                      {pending ? "…" : done ? "Оформлено" : ui.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

      </div>
    </div>
  );
}
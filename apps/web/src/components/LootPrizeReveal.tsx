import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { LootReward } from "@tapforge/shared";
import { lootWithdrawUi } from "@tapforge/shared";
import { CoinIcon } from "./CoinIcon";
import { LootRewardGlyph } from "./LootRewardGlyph";
import { playSfx, type SfxId } from "../lib/sfx";
import "./LootPrizeReveal.css";

function formatCoinGrant(coins: string): string {
  return Number(coins).toLocaleString("ru-RU");
}

type Props = {
  reward: LootReward;
  onClose: () => void;
  /** Звук только когда карточка приза реально показана (не при старте анимации колеса). */
  sfxOnShow?: SfxId;
};

type WithdrawPhase = "idle" | "pending" | "done";

export function LootPrizeReveal({ reward, onClose, sfxOnShow }: Props) {
  const [entered, setEntered] = useState(false);
  const [withdrawPhase, setWithdrawPhase] = useState<WithdrawPhase>("idle");
  const withdraw = useMemo(() => lootWithdrawUi(reward), [reward]);
  const coinGrant =
    reward.kind === "coins" && reward.coins ? reward.coins : null;

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!cancelled) setEntered(true);
        });
      });
    }, 48);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!entered || !sfxOnShow) return;
    playSfx(sfxOnShow);
  }, [entered, sfxOnShow]);

  const onWithdrawStub = () => {
    setWithdrawPhase("pending");
    window.setTimeout(() => setWithdrawPhase("done"), 720);
  };

  return createPortal(
    <div
      className={`loot-prize-overlay${
        entered ? " loot-prize-overlay--visible" : ""
      }`}
      role="dialog"
      aria-modal
      aria-labelledby="loot-prize-title"
    >
      <button
        type="button"
        className="loot-prize-overlay__backdrop"
        aria-label="Закрыть"
        onClick={onClose}
      />
      <article className="loot-prize-card">
        <div className="loot-prize-card__shine" aria-hidden />
        <p className="loot-prize-card__kicker muted small">Твой приз</p>
        <div className="loot-prize-card__icon" aria-hidden>
          {coinGrant ? (
            <CoinIcon size="xl" className="loot-prize-card__coin" />
          ) : (
            <span className="loot-prize-card__glyph">
              <LootRewardGlyph reward={reward} size="md" />
            </span>
          )}
        </div>
        <h2 id="loot-prize-title" className="loot-prize-card__title">
          {coinGrant
            ? `+${formatCoinGrant(coinGrant)} золота`
            : reward.title}
        </h2>
        {coinGrant && (
          <p className="loot-prize-card__hint muted small">
            Зачислено на игровой баланс. Золото не выводится.
          </p>
        )}
        {withdraw.showWithdraw && withdraw.hint && (
          <p className="loot-prize-card__hint muted small">{withdraw.hint}</p>
        )}

        {withdraw.showWithdraw && (
          <div
            className={`loot-withdraw${
              withdrawPhase !== "idle" ? " loot-withdraw--active" : ""
            }`}
          >
            <div className="loot-withdraw__head">
              <span className="loot-withdraw__icon" aria-hidden>
                {withdrawPhase === "done" ? "✓" : "↗"}
              </span>
              <div className="loot-withdraw__meta">
                <span className="loot-withdraw__label">Вывод приза</span>
                {(withdrawPhase === "idle" || withdrawPhase === "pending") && (
                  <span className="loot-withdraw__status muted small">
                    {withdrawPhase === "idle"
                      ? "Готово к оформлению"
                      : "Оформляем вывод…"}
                  </span>
                )}
              </div>
            </div>
            {withdrawPhase === "done" && (
              <p className="loot-withdraw__message" role="status">
                {withdraw.stubMessage}
              </p>
            )}
          </div>
        )}

        <div className="loot-prize-card__actions">
          {withdraw.showWithdraw && withdrawPhase !== "done" && (
            <button
              type="button"
              className="btn-primary loot-prize-card__btn loot-prize-card__btn--withdraw"
              disabled={withdrawPhase === "pending"}
              onClick={onWithdrawStub}
            >
              {withdrawPhase === "pending" ? "Подождите…" : withdraw.label}
            </button>
          )}
          <button
            type="button"
            className={
              withdraw.showWithdraw
                ? "loot-prize-card__btn-secondary"
                : "btn-primary loot-prize-card__btn"
            }
            onClick={onClose}
          >
            {withdraw.showWithdraw && withdrawPhase !== "done"
              ? "Позже"
              : "Готово"}
          </button>
        </div>
      </article>
    </div>,
    document.body,
  );
}
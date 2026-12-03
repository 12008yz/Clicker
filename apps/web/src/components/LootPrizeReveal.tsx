import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { LootReward } from "@tapforge/shared";
import {
  isLootVoucherRedeemable,
  lootVoucherWithdrawLabel,
} from "@tapforge/shared";
import "./LootPrizeReveal.css";

type Props = {
  reward: LootReward;
  onClose: () => void;
};

export function LootPrizeReveal({ reward, onClose }: Props) {
  const [entered, setEntered] = useState(false);
  const [withdrawNote, setWithdrawNote] = useState<string | null>(null);
  const redeemable =
    reward.kind === "voucher" &&
    reward.voucherId &&
    isLootVoucherRedeemable(reward);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const onWithdrawStub = () => {
    const label =
      reward.voucherId != null
        ? lootVoucherWithdrawLabel(reward.voucherId)
        : "Вывести";
    setWithdrawNote(
      `${label}: заявка в очереди (заглушка). Скоро подключим авто-вывод в Telegram.`,
    );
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
        <p className="loot-prize-card__kicker muted small">Твой приз</p>
        <div className="loot-prize-card__icon" aria-hidden>
          {reward.emoji}
        </div>
        <h2 id="loot-prize-title" className="loot-prize-card__title">
          {reward.title}
        </h2>
        {reward.kind === "coins" && reward.coins && (
          <p className="loot-prize-card__coins">+{reward.coins} монет</p>
        )}
        {reward.kind === "voucher" && (
          <p className="loot-prize-card__hint muted small">
            Заявка сохранена — можно оформить вывод.
          </p>
        )}
        {withdrawNote && (
          <p className="loot-prize-card__note" role="status">
            {withdrawNote}
          </p>
        )}
        <div className="loot-prize-card__actions">
          {redeemable && (
            <button
              type="button"
              className="btn-primary loot-prize-card__btn"
              onClick={onWithdrawStub}
            >
              {lootVoucherWithdrawLabel(reward.voucherId!)}
            </button>
          )}
          <button
            type="button"
            className={
              redeemable
                ? "loot-prize-card__btn-secondary"
                : "btn-primary loot-prize-card__btn"
            }
            onClick={onClose}
          >
            {redeemable ? "Позже" : "Забрать"}
          </button>
        </div>
      </article>
    </div>,
    document.body,
  );
}
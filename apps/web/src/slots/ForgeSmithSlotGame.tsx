import { useCallback, useRef, useState } from "react";
import type { SlotSpinResponse } from "@tapforge/shared";
import { SLOT_SPIN_COST_COINS } from "@tapforge/shared";
import { spinSlot } from "../api";
import { SlotMachine, type SlotSpinReveal } from "../components/SlotMachine";
import { GoldPriceInline } from "../components/GoldPriceInline";
import { formatApiError } from "../lib/apiErrors";
import { balanceAfterBet, balanceAfterFee } from "../lib/spendCoins";
import "./ForgeSmithSlotGame.css";

type Props = {
  token: string;
  coins: string;
  readProfileCoins?: () => bigint;
  pendingTaps?: number;
  beforeSpend?: () => Promise<boolean>;
  onProfile: (patch: { coins: string }) => void;
};

function formatGold(n: number | bigint): string {
  return Number(n).toLocaleString("ru-RU");
}

function slotErrorMessage(key: string): string {
  if (key === "insufficient_coins") return "Не хватает золота";
  return formatApiError(key);
}

export function ForgeSmithSlotGame({
  token,
  coins: coinsStr,
  readProfileCoins,
  pendingTaps = 0,
  beforeSpend,
  onProfile,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [spinReveal, setSpinReveal] = useState<SlotSpinReveal | null>(null);
  const [spinNonce, setSpinNonce] = useState(0);
  const pendingRef = useRef<SlotSpinResponse | null>(null);
  const [lastWin, setLastWin] = useState<number | null>(null);
  const [bonusModal, setBonusModal] = useState<{
    coins: number;
    picked: number | null;
  } | null>(null);

  const coins = BigInt(coinsStr);
  const canAfford = coins >= BigInt(SLOT_SPIN_COST_COINS);

  const onSpinSettled = useCallback(() => {
    const res = pendingRef.current;
    pendingRef.current = null;
    if (!res) return;

    onProfile({ coins: res.profile.coins });
    setLastWin(res.coinsWon);
    if (res.coinsWon > 0) {
      try {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred(
          res.coinsWon >= res.betCoins * 5 ? "heavy" : "light",
        );
      } catch {
        /* outside TMA */
      }
    }

    if (res.bonusTriggered && res.bonusPickCoins > 0) {
      setBonusModal({ coins: res.bonusPickCoins, picked: null });
    }

    setBusy(false);
  }, [onProfile]);

  const handleSpin = async () => {
    if (busy) return;
    setError(null);
    setLastWin(null);

    if (beforeSpend) {
      const ok = await beforeSpend();
      if (!ok) {
        setError(
          "Не удалось синхронизировать клики. Вернись на главную или подожди.",
        );
        return;
      }
    }

    const bet = BigInt(SLOT_SPIN_COST_COINS);
    const balanceNow = readProfileCoins?.() ?? coins;
    if (balanceNow < bet) {
      setError("Не хватает золота");
      return;
    }

    let revertBalance: bigint | null = balanceNow;
    setBusy(true);
    onProfile({ coins: balanceAfterFee(balanceNow, bet) });
    try {
      try {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
      } catch {
        /* outside TMA */
      }
      const res = await spinSlot(token);
      pendingRef.current = res;
      onProfile({
        coins: balanceAfterBet(res.profile.coins, BigInt(res.coinsWon)),
      });
      setSpinReveal({
        grid: res.grid,
        winningRows: res.lineWins.map((w) => w.row),
        nonce: spinNonce + 1,
      });
      setSpinNonce((n) => n + 1);
    } catch (e) {
      if (revertBalance != null) {
        onProfile({ coins: revertBalance.toString() });
      }
      setBusy(false);
      setError(slotErrorMessage(e instanceof Error ? e.message : "error"));
    }
  };

  return (
    <div className="forge-slot">
      <SlotMachine spinReveal={spinReveal} onSettled={onSpinSettled} />

      <div className="forge-slot__actions">
        <button
          type="button"
          className="btn-primary forge-slot__spin"
          disabled={busy || !canAfford}
          onClick={() => void handleSpin()}
        >
          {busy ? "Крутим…" : "Крутить"}
        </button>
        <p className="forge-slot__cost muted">
          Ставка{" "}
          <GoldPriceInline text={formatGold(SLOT_SPIN_COST_COINS)} />
          {pendingTaps > 0 ? ` · в очереди ${pendingTaps} тапов` : ""}
        </p>
        {error ? <p className="forge-slot__error">{error}</p> : null}
        {lastWin != null && lastWin > 0 && !busy ? (
          <p className="forge-slot__win">
            Выигрыш +{formatGold(lastWin)} золота
          </p>
        ) : null}
      </div>

      {bonusModal ? (
        <div
          className="forge-slot-bonus-overlay"
          role="dialog"
          aria-modal
          aria-labelledby="forge-slot-bonus-title"
        >
          <div className="forge-slot-bonus-modal game-panel">
            <h2 id="forge-slot-bonus-title" className="forge-slot-bonus-modal__title">
              Бонус-круг!
            </h2>
            <p className="forge-slot-bonus-modal__lead muted">
              Выбери сундук — внутри дополнительное золото.
            </p>
            <div className="forge-slot-bonus-modal__chests">
              {[0, 1, 2].map((i) => (
                <button
                  key={i}
                  type="button"
                  className={`forge-slot-bonus-modal__chest${bonusModal.picked != null ? (bonusModal.picked === i ? " forge-slot-bonus-modal__chest--win" : " forge-slot-bonus-modal__chest--dim") : ""}`}
                  disabled={bonusModal.picked != null}
                  onClick={() =>
                    setBonusModal((b) => (b ? { ...b, picked: i } : b))
                  }
                >
                  <span aria-hidden>📦</span>
                  {bonusModal.picked === i ? (
                    <span className="forge-slot-bonus-modal__prize">
                      +{formatGold(bonusModal.coins)}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
            {bonusModal.picked != null ? (
              <button
                type="button"
                className="btn-ghost forge-slot-bonus-modal__close"
                onClick={() => setBonusModal(null)}
              >
                Забрать
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
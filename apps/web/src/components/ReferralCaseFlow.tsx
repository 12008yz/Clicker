import { useCallback, useRef, useState } from "react";
import {
  buildReferralCaseRouletteSequence,
  type ReferralPendingCase,
  type LootReward,
} from "@tapforge/shared";
import { openReferralCase } from "../api";
import { CaseOpenRoulette } from "./CaseOpenRoulette";
import { LootPrizeReveal } from "./LootPrizeReveal";
import "./LeaderboardWeeklyPrizeFlow.css";

type Props = {
  token: string;
  pending: ReferralPendingCase;
  onConsumed: () => void;
};

export function ReferralCaseFlow({ token, pending, onConsumed }: Props) {
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roulette, setRoulette] = useState<{
    items: LootReward[];
    winIndex: number;
  } | null>(null);
  const [prizeReveal, setPrizeReveal] = useState<LootReward | null>(null);
  const pendingRef = useRef<LootReward | null>(null);

  const showIntro = !dismissed && !roulette && !prizeReveal;

  const onOpen = useCallback(async () => {
    if (busy || roulette) return;
    setBusy(true);
    setError(null);
    try {
      const res = await openReferralCase(token, pending.referralId);
      pendingRef.current = res.reward;
      setRoulette(
        buildReferralCaseRouletteSequence(res.reward, () => Math.random()),
      );
    } catch (e) {
      const key = e instanceof Error ? e.message : "loot_failed";
      setError(caseErrorMessage(key));
      setBusy(false);
    }
  }, [busy, pending.referralId, roulette, token]);

  const onRouletteSettled = useCallback(() => {
    const reward = pendingRef.current;
    pendingRef.current = null;
    setRoulette(null);
    setBusy(false);
    if (reward) setPrizeReveal(reward);
  }, []);

  const closeReveal = useCallback(() => {
    setPrizeReveal(null);
    setDismissed(true);
    onConsumed();
  }, [onConsumed]);

  if (!showIntro && !roulette && !prizeReveal) {
    return null;
  }

  const title =
    pending.role === "referrer"
      ? "Друг выполнил серию 3 дня!"
      : "Ты выполнил серию 3 дня!";

  return (
    <>
      {showIntro ? (
        <div
          className="lb-prize-intro"
          role="dialog"
          aria-labelledby="ref-case-title"
        >
          <button
            type="button"
            className="lb-prize-intro__backdrop"
            aria-label="Закрыть"
            onClick={() => setDismissed(true)}
          />
          <div className="lb-prize-intro__card">
            <p className="lb-prize-intro__eyebrow">
              {pending.role === "referrer" ? "Приглашение" : "Твой бонус"}
            </p>
            <h2 id="ref-case-title" className="lb-prize-intro__title">
              {title}
            </h2>
            <p className="lb-prize-intro__lead muted">
              {pending.role === "referrer" ? (
                <>
                  <strong>{pending.counterpartyName}</strong> играет серией — ваш
                  призовой кейс готов. Подарки, Stars, GRAM, Premium или NFT, без
                  золота.
                </>
              ) : (
                <>
                  За серию в игре — призовой кейс. Подарки, Stars, GRAM, Premium
                  или NFT, без золота.
                </>
              )}
            </p>
            {error ? <p className="error small">{error}</p> : null}
            <button
              type="button"
              className="btn btn--primary lb-prize-intro__open"
              disabled={busy}
              onClick={() => void onOpen()}
            >
              Открыть кейс
            </button>
            <button
              type="button"
              className="btn btn--ghost lb-prize-intro__later"
              disabled={busy}
              onClick={() => setDismissed(true)}
            >
              Позже
            </button>
          </div>
        </div>
      ) : null}

      {roulette ? (
        <CaseOpenRoulette
          items={roulette.items}
          winIndex={roulette.winIndex}
          onSettled={onRouletteSettled}
        />
      ) : null}

      {prizeReveal ? (
        <LootPrizeReveal
          reward={prizeReveal}
          sfxOnShow="questComplete"
          onClose={closeReveal}
        />
      ) : null}
    </>
  );
}

function caseErrorMessage(key: string): string {
  switch (key) {
    case "no_case":
      return "Кейс не найден. Обнови профиль.";
    default:
      return "Не удалось открыть кейс.";
  }
}
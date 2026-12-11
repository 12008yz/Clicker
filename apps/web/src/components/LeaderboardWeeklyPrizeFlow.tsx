import { useCallback, useEffect, useRef, useState } from "react";
import {
  buildLeaderboardPrizeRouletteSequence,
  LEADERBOARD_PRIZE_RANK_LABEL,
  type LeaderboardPendingPrize,
  type LootReward,
} from "@tapforge/shared";
import { openLeaderboardPrize } from "../api";
import { CaseOpenRoulette } from "./CaseOpenRoulette";
import { LootPrizeReveal } from "./LootPrizeReveal";
import "./LeaderboardWeeklyPrizeFlow.css";

type Props = {
  token: string;
  pending: LeaderboardPendingPrize;
  onConsumed: () => void;
};

export function LeaderboardWeeklyPrizeFlow({
  token,
  pending,
  onConsumed,
}: Props) {
  const [dismissedWeek, setDismissedWeek] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roulette, setRoulette] = useState<{
    items: LootReward[];
    winIndex: number;
  } | null>(null);
  const [prizeReveal, setPrizeReveal] = useState<LootReward | null>(null);
  const pendingOpenRef = useRef<LootReward | null>(null);

  useEffect(() => {
    if (pending.weekStart !== dismissedWeek) {
      setError(null);
    }
  }, [pending.weekStart, dismissedWeek]);

  const showIntro =
    dismissedWeek !== pending.weekStart && !roulette && !prizeReveal;

  const onOpen = useCallback(async () => {
    if (busy || roulette) return;
    setBusy(true);
    setError(null);
    try {
      const res = await openLeaderboardPrize(token, pending.weekStart);
      pendingOpenRef.current = res.reward;
      setRoulette(
        buildLeaderboardPrizeRouletteSequence(pending.rank, res.reward, () =>
          Math.random(),
        ),
      );
    } catch (e) {
      const key = e instanceof Error ? e.message : "loot_failed";
      setError(prizeErrorMessage(key));
      setBusy(false);
    }
  }, [busy, pending.rank, pending.weekStart, roulette, token]);

  const onRouletteSettled = useCallback(() => {
    const reward = pendingOpenRef.current;
    pendingOpenRef.current = null;
    setRoulette(null);
    setBusy(false);
    if (reward) setPrizeReveal(reward);
  }, []);

  const closeReveal = useCallback(() => {
    setPrizeReveal(null);
    setDismissedWeek(pending.weekStart);
    onConsumed();
  }, [onConsumed, pending.weekStart]);

  const later = useCallback(() => {
    setDismissedWeek(pending.weekStart);
  }, [pending.weekStart]);

  if (!showIntro && !roulette && !prizeReveal) {
    return null;
  }

  return (
    <>
      {showIntro ? (
        <div
          className="lb-prize-intro"
          role="dialog"
          aria-labelledby="lb-prize-intro-title"
        >
          <button
            type="button"
            className="lb-prize-intro__backdrop"
            aria-label="Закрыть"
            onClick={later}
          />
          <div className="lb-prize-intro__card">
            <p className="lb-prize-intro__eyebrow">Итоги недели</p>
            <h2 id="lb-prize-intro-title" className="lb-prize-intro__title">
              {LEADERBOARD_PRIZE_RANK_LABEL[pending.rank]}
            </h2>
            <p className="lb-prize-intro__lead muted">
              Твой призовой кейс готов. Внутри только подарки, Stars, GRAM,
              Premium и NFT — без золота. Чем выше место, тем щедрее шансы.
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
              onClick={later}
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

function prizeErrorMessage(key: string): string {
  switch (key) {
    case "no_prize":
      return "Приз не найден. Обнови топ.";
    case "already_opened":
      return "Кейс уже открыт.";
    case "week_not_closed":
      return "Неделя ещё не завершена.";
    default:
      return "Не удалось открыть кейс. Попробуй ещё раз.";
  }
}
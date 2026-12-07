import { useCallback, useEffect, useState } from "react";
import type { QuestsTodayResponse } from "@tapforge/shared";
import { claimQuest, fetchQuestsToday } from "../api";
import "../screens/QuestsScreen.css";

type Props = {
  token: string;
  active: boolean;
  /** В модалке: без дублирующего заголовка, компактная вёрстка */
  embedded?: boolean;
  onCoinsChange: (coins: string) => void;
  onStreakMaybe?: () => void;
  onClaimableChange?: (hasClaimable: boolean) => void;
};

export function DailyQuestsPanel({
  token,
  active,
  onCoinsChange,
  onStreakMaybe,
  onClaimableChange,
  embedded = false,
}: Props) {
  const [data, setData] = useState<QuestsTodayResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [celebrateId, setCelebrateId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const fresh = await fetchQuestsToday(token);
      setData(fresh);
      const claimable = fresh.quests.some(
        (q) => q.completed && !q.claimed,
      );
      onClaimableChange?.(claimable);
    } catch {
      setError("quests_load_failed");
    } finally {
      setLoading(false);
    }
  }, [token, onClaimableChange]);

  useEffect(() => {
    if (!active) return;
    void load();
  }, [active, load]);

  const onClaim = async (templateId: string) => {
    if (claiming) return;
    setClaiming(templateId);
    setError(null);
    try {
      const res = await claimQuest(token, templateId);
      onCoinsChange(res.profile.coins);
      onStreakMaybe?.();

      setData((prev) => {
        if (!prev) return prev;
        const nextQuests = prev.quests.map((q) =>
          q.templateId === templateId ? { ...q, claimed: true } : q,
        );
        const claimedQuest = prev.quests.find((q) => q.templateId === templateId);
        const pointsDelta = claimedQuest?.rewardQuestPoints ?? 0;
        const claimable = nextQuests.some((q) => q.completed && !q.claimed);
        onClaimableChange?.(claimable);
        return {
          ...prev,
          quests: nextQuests,
          questPointsToday: prev.questPointsToday + pointsDelta,
        };
      });

      setCelebrateId(templateId);
      window.setTimeout(() => setCelebrateId(null), 560);

      window.setTimeout(() => {
        void load();
      }, 700);
    } catch {
      setError("claim_failed");
    } finally {
      window.setTimeout(() => setClaiming(null), 280);
    }
  };

  if (loading) {
    return <p className="muted center">Загрузка заданий…</p>;
  }

  if (error && !data) {
    return <p className="error center">{error}</p>;
  }

  if (!data) return null;

  return (
    <>
      {embedded ? (
        <p className="quests-modal__meta muted">
          {data.gameDate}
          {data.dailyLogin ? " · вход на главной" : ""}
          {" · очки: "}
          <strong>{data.questPointsToday}</strong>
        </p>
      ) : (
        <header className="quests-screen__head">
          <h2 className="screen-title">Ежедневные задания</h2>
          <p className="screen-sub">
            День {data.gameDate}
            {data.dailyLogin ? " · на главной" : ""}
            {" · "}
            очки сегодня: <strong>{data.questPointsToday}</strong>
          </p>
        </header>
      )}

      {error && (
        <p className="error center" style={{ fontSize: "0.8rem" }}>
          {error}
        </p>
      )}

      <ul className="quest-list">
        {data.quests.map((q) => {
          const pct = Math.min(100, (q.progress / q.target) * 100);
          const canClaim = q.completed && !q.claimed;
          const busy = claiming === q.templateId;
          const cardClass = [
            "quest-card",
            "glass-card",
            q.claimed ? "quest-card--claimed" : "",
            celebrateId === q.templateId ? "quest-card--celebrate" : "",
          ]
            .filter(Boolean)
            .join(" ");

          const progressLine = (
            <p className="quest-card__progress">
              {q.progress}/{q.target}
              {q.rewardQuestPoints > 0 && (
                <span className="muted"> · +{q.rewardQuestPoints} очк.</span>
              )}
            </p>
          );

          const action = q.claimed ? (
            <p className="quest-card__done">Получено</p>
          ) : (
            <button
              type="button"
              className={[
                canClaim ? "btn-primary" : "btn-ghost",
                embedded ? "quest-card__btn" : "",
                busy ? "quest-card__btn--busy" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              disabled={!canClaim || busy}
              onClick={() => void onClaim(q.templateId)}
            >
              {busy ? "…" : canClaim ? "Забрать" : "В работе"}
            </button>
          );

          return (
            <li key={q.templateId} className={cardClass}>
              <div className="quest-card__top">
                <h3>{q.title}</h3>
                <span className="quest-card__reward">+{q.rewardCoins}</span>
              </div>
              {!embedded && <p className="muted small">{q.description}</p>}
              <div className="progress-track quest-card__bar">
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>
              {embedded ? (
                <div className="quest-card__footer">
                  {progressLine}
                  {action}
                </div>
              ) : (
                <>
                  {progressLine}
                  {action}
                </>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
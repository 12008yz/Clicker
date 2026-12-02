import { useCallback, useEffect, useState } from "react";
import type { QuestsTodayResponse } from "@tapforge/shared";
import { claimQuest, fetchQuestsToday } from "../api";
import { SeasonPassPanel } from "../components/SeasonPassPanel";
import "./QuestsScreen.css";

type Props = {
  token: string;
  active: boolean;
  onCoinsChange: (coins: string) => void;
  onStreakMaybe?: () => void;
};

export function QuestsScreen({
  token,
  active,
  onCoinsChange,
  onStreakMaybe,
}: Props) {
  const [data, setData] = useState<QuestsTodayResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claiming, setClaiming] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const fresh = await fetchQuestsToday(token);
      setData(fresh);
    } catch {
      setError("quests_load_failed");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!active) return;
    void load();
  }, [active, load]);

  const onClaim = async (templateId: string) => {
    setClaiming(templateId);
    try {
      const res = await claimQuest(token, templateId);
      onCoinsChange(res.profile.coins);
      onStreakMaybe?.();
      await load();
    } catch {
      setError("claim_failed");
    } finally {
      setClaiming(null);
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
    <div className="quests-screen">
      <SeasonPassPanel
        token={token}
        active={active}
        onCoinsChange={onCoinsChange}
        onPremiumPurchased={onStreakMaybe}
      />
      <header className="quests-screen__head">
        <h2 className="screen-title">Ежедневные задания</h2>
        <p className="screen-sub">
          День {data.gameDate}
          {data.dailyLogin ? " · в кузнице" : ""}
          {" · "}
          очки сегодня: <strong>{data.questPointsToday}</strong>
        </p>
      </header>

      <ul className="quest-list">
        {data.quests.map((q) => {
          const pct = Math.min(100, (q.progress / q.target) * 100);
          const canClaim = q.completed && !q.claimed;
          return (
            <li key={q.templateId} className="quest-card glass-card">
              <div className="quest-card__top">
                <h3>{q.title}</h3>
                <span className="quest-card__reward">+{q.rewardCoins}</span>
              </div>
              <p className="muted small">{q.description}</p>
              <div className="progress-track quest-card__bar">
                <div
                  className="progress-fill"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="quest-card__progress">
                {q.progress}/{q.target}
                {q.rewardQuestPoints > 0 && (
                  <span className="muted"> · +{q.rewardQuestPoints} очк.</span>
                )}
              </p>
              {q.claimed ? (
                <p className="quest-card__done">Получено</p>
              ) : (
                <button
                  type="button"
                  className={canClaim ? "btn-primary" : "btn-ghost"}
                  disabled={!canClaim || claiming === q.templateId}
                  onClick={() => void onClaim(q.templateId)}
                >
                  {canClaim ? "Забрать" : "В работе"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
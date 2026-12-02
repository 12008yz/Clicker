import { useCallback, useEffect, useState } from "react";
import type {
  ClanLeaderboardResponse,
  LeaderboardWeekEntry,
  LeaderboardWeekResponse,
} from "@tapforge/shared";
import { fetchClanLeaderboard, fetchLeaderboardWeek } from "../api";
import "./LeaderboardScreen.css";

type Props = {
  token: string;
  active: boolean;
};

function badgeEmoji(badge: LeaderboardWeekEntry["badge"]): string {
  if (badge === "gold") return "🥇";
  if (badge === "silver") return "🥈";
  if (badge === "bronze") return "🥉";
  return "";
}

function avatarLetter(name: string): string {
  const t = name.replace(/^@/, "").trim();
  return (t[0] ?? "?").toUpperCase();
}

export function LeaderboardScreen({ token, active }: Props) {
  const [data, setData] = useState<LeaderboardWeekResponse | null>(null);
  const [clanData, setClanData] = useState<ClanLeaderboardResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [fresh, clans] = await Promise.all([
        fetchLeaderboardWeek(token),
        fetchClanLeaderboard(token),
      ]);
      setData(fresh);
      setClanData(clans);
    } catch {
      setError("leaderboard_load_failed");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!active) return;
    void load();
  }, [active, load]);

  if (loading) {
    return <p className="muted center">Загрузка топа…</p>;
  }

  if (error && !data) {
    return <p className="error center">{error}</p>;
  }

  if (!data) return null;

  const f = data.formula;

  return (
    <div className="leaderboard-screen">
      <header className="leaderboard-screen__head">
        <h2>Топ недели</h2>
        <p className="muted small">
          {data.weekStart} — {data.weekEnd}
        </p>
        {data.me && (
          <p className="leaderboard-screen__me">
            Твой счёт: <strong>{data.me.score}</strong>
            {data.me.rank != null ? ` · место ${data.me.rank}` : ""}
          </p>
        )}
      </header>

      <div className="leaderboard-prize">
        <p>{f.note}</p>
      </div>

      <details className="leaderboard-formula muted small">
        <summary>Как считается активность</summary>
        <ul>
          <li>Клики × {f.wClicks}</li>
          <li>Очки квестов × {f.wQuests}</li>
          <li>Серия дней (до {f.streakCap}) × {f.wStreak}</li>
          <li>Комбо-тиеры за неделю × {f.wCombo}</li>
        </ul>
      </details>

      {data.entries.length === 0 ? (
        <p className="muted center">Пока никого в рейтинге. Тапай и заходи почаще!</p>
      ) : (
        <ul className="leaderboard-list">
          {data.entries.map((e) => (
            <li key={`${e.rank}-${e.displayName}`} className="leaderboard-row">
              <span
                className={`leaderboard-row__rank${e.badge ? ` leaderboard-row__rank--${e.badge}` : ""}`}
              >
                {e.badge ? badgeEmoji(e.badge) : e.rank}
              </span>
              <span className="leaderboard-row__avatar">
                {avatarLetter(e.displayName)}
              </span>
              <span className="leaderboard-row__name">{e.displayName}</span>
              <span className="leaderboard-row__score">{e.score}</span>
            </li>
          ))}
        </ul>
      )}

      {clanData && (
        <section className="leaderboard-clans">
          <h3>Топ кланов</h3>
          <p className="muted small">{clanData.disclaimer}</p>
          {clanData.myClan && (
            <p className="leaderboard-screen__me">
              Твой клан:{" "}
              <strong>{clanData.myClan.score}</strong>
              {clanData.myClan.rank != null
                ? ` · место ${clanData.myClan.rank}`
                : " · нет очков за неделю"}
            </p>
          )}
          {clanData.entries.length === 0 ? (
            <p className="muted small">Кланов с активностью за неделю пока нет.</p>
          ) : (
            <ul className="leaderboard-list">
              {clanData.entries.map((c) => (
                <li key={c.clanId} className="leaderboard-row">
                  <span className="leaderboard-row__rank">{c.rank}</span>
                  <span className="leaderboard-row__name">{c.title}</span>
                  <span className="leaderboard-row__score">{c.score}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
import { useCallback, useEffect, useState } from "react";
import type {
  ClanLeaderboardResponse,
  LeaderboardWeekEntry,
  LeaderboardWeekResponse,
} from "@tapforge/shared";
import { fetchClanLeaderboard, fetchLeaderboardWeek } from "../api";
import { WeeklyPodium } from "../components/WeeklyPodium";
import "./LeaderboardScreen.css";

type Props = {
  token: string;
  active: boolean;
};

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
    setLoading(true);
    setError(null);
    try {
      const fresh = await fetchLeaderboardWeek(token);
      setData(fresh);
    } catch {
      setError("leaderboard_load_failed");
    } finally {
      setLoading(false);
    }
    void fetchClanLeaderboard(token)
      .then(setClanData)
      .catch(() => {
        /* кланы — фоном */
      });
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
  const rest = data.entries.filter((e) => e.rank > 3);

  return (
    <div className="leaderboard-screen">
      <header className="leaderboard-screen__head">
        <h2 className="screen-title">Топ недели</h2>
        <p className="muted small">
          {data.weekStart} — {data.weekEnd}
        </p>
        {data.me && (
          <p className="leaderboard-screen__me">
            Ты: <strong>{data.me.score.toLocaleString("ru-RU")}</strong>
            {data.me.rank != null
              ? ` · ${data.me.rank} место`
              : data.me.score > 0
                ? " · ниже топ-50 (недельный счёт есть)"
                : " · в топе нет активности за эту неделю — тапай в кузнице"}
          </p>
        )}
      </header>

      <div className="leaderboard-prize">
        <p className="leaderboard-prize__lead">Топ‑3 забирают приз</p>
        <p className="leaderboard-prize__body">
          В конце недели — <strong>случайная награда</strong> из витрины: подарок,
          Stars или бонус в лавке. Чем выше ступень — тем жирнее пул.
        </p>
      </div>

      {data.entries.length === 0 ? (
        <p className="muted center">Пока пусто. Тапай — место само прилетит.</p>
      ) : (
        <>
          <WeeklyPodium entries={data.entries} />
          {rest.length > 0 && (
            <>
              <h3 className="leaderboard-rest__title">Дальше в рейтинге</h3>
              <ul className="leaderboard-list">
                {rest.map((e) => (
                  <LeaderboardRow key={`${e.rank}-${e.displayName}`} entry={e} />
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <details className="leaderboard-formula muted small">
        <summary>Как считается активность</summary>
        <ul>
          <li>Клики × {f.wClicks}</li>
          <li>Очки квестов × {f.wQuests}</li>
          <li>Серия дней (до {f.streakCap}) × {f.wStreak}</li>
          <li>Комбо-тиеры за неделю × {f.wCombo}</li>
        </ul>
      </details>

      {clanData && (
        <section className="leaderboard-clans">
          <h3>Топ кланов</h3>
          {clanData.myClan && (
            <p className="leaderboard-screen__me">
              Твой клан:{" "}
              <strong>{clanData.myClan.score.toLocaleString("ru-RU")}</strong>
              {clanData.myClan.rank != null
                ? ` · ${clanData.myClan.rank} место`
                : ""}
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
                  <span className="leaderboard-row__score">
                    {c.score.toLocaleString("ru-RU")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function LeaderboardRow({ entry: e }: { entry: LeaderboardWeekEntry }) {
  return (
    <li className="leaderboard-row">
      <span className="leaderboard-row__rank">{e.rank}</span>
      <span className="leaderboard-row__avatar">{avatarLetter(e.displayName)}</span>
      <span className="leaderboard-row__name">{e.displayName}</span>
      <span className="leaderboard-row__score">
        {e.score.toLocaleString("ru-RU")}
      </span>
    </li>
  );
}
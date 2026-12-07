import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ClanLeaderboardResponse,
  LeaderboardWeekEntry,
  LeaderboardWeekResponse,
} from "@tapforge/shared";
import { fetchClanLeaderboard, fetchLeaderboardWeek } from "../api";
import { PlayerProfileSheet } from "../components/profile/PlayerProfileSheet";
import { WeeklyPodium } from "../components/WeeklyPodium";
import "./LeaderboardScreen.css";

type Props = {
  token: string;
  active?: boolean;
  /** Меняется после тапов; вместе с `tapQueueClear` — когда клики ушли на сервер. */
  activityRevision?: number;
  tapQueueClear?: number;
  onOpenMyProfile?: () => void;
};

function avatarLetter(name: string): string {
  const t = name.replace(/^@/, "").trim();
  return (t[0] ?? "?").toUpperCase();
}

export function LeaderboardScreen({
  token,
  active = false,
  activityRevision = 0,
  tapQueueClear = 0,
  onOpenMyProfile,
}: Props) {
  const [data, setData] = useState<LeaderboardWeekResponse | null>(null);
  const [clanData, setClanData] = useState<ClanLeaderboardResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const fresh = await fetchLeaderboardWeek(token);
      setData(fresh);
      setError(null);
    } catch {
      if (!silent) setError("leaderboard_load_failed");
    } finally {
      if (!silent) setLoading(false);
    }
    void fetchClanLeaderboard(token)
      .then(setClanData)
      .catch(() => {
        /* кланы — фоном */
      });
  }, [token]);

  const wasActiveRef = useRef(false);

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    if (!active) {
      wasActiveRef.current = false;
      return;
    }
    if (!wasActiveRef.current) {
      wasActiveRef.current = true;
      void load(true);
      return;
    }
    if (activityRevision <= 0 && tapQueueClear <= 0) return;
    const id = window.setTimeout(() => void load(true), 450);
    return () => clearTimeout(id);
  }, [active, activityRevision, tapQueueClear, load]);

  const openPlayer = (userId: string) => setSelectedUserId(userId);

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
                : data.me.excludedReason === "banned"
                  ? " · аккаунт ограничен"
                  : " · в топе нет активности за эту неделю — тапай на главной"}
            {data.me.prizeEligible === false &&
              data.me.excludedReason === "fraud" &&
              data.me.score > 0 && (
                <span className="leaderboard-screen__me-note">
                  {" "}
                  · приз недели недоступен (античит)
                </span>
              )}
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
          <WeeklyPodium entries={data.entries} onPlayerClick={openPlayer} />
          {rest.length > 0 && (
            <>
              <h3 className="leaderboard-rest__title">Дальше в рейтинге</h3>
              <ul className="leaderboard-list">
                {rest.map((e) => (
                  <LeaderboardRow
                    key={e.userId}
                    entry={e}
                    onOpen={() => openPlayer(e.userId)}
                  />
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

      <PlayerProfileSheet
        token={token}
        userId={selectedUserId}
        onClose={() => setSelectedUserId(null)}
        onOpenMyProfile={onOpenMyProfile}
      />
    </div>
  );
}

function LeaderboardRow({
  entry: e,
  onOpen,
}: {
  entry: LeaderboardWeekEntry;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="leaderboard-row leaderboard-row--btn"
        onClick={onOpen}
        aria-label={`Профиль: ${e.displayName}`}
      >
        <span className="leaderboard-row__rank">{e.rank}</span>
        <span className="leaderboard-row__avatar">{avatarLetter(e.displayName)}</span>
        <span className="leaderboard-row__name">{e.displayName}</span>
        <span className="leaderboard-row__score">
          {e.score.toLocaleString("ru-RU")}
        </span>
      </button>
    </li>
  );
}
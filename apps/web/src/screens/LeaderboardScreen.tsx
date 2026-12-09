import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ClanLeaderboardResponse,
  LeaderboardWeekEntry,
  LeaderboardWeekResponse,
} from "@tapforge/shared";
import { fetchClanLeaderboard, fetchLeaderboardWeek } from "../api";
import { PlayerProfileSheet } from "../components/profile/PlayerProfileSheet";
import { UserPhotoAvatar } from "../components/UserPhotoAvatar";
import { LeaderboardMeCard } from "../components/LeaderboardMeCard";
import {
  cosmeticLabelShort,
  equippedCosmeticByKind,
} from "../lib/equippedCosmetics";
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
        {data.me ? <LeaderboardMeCard me={data.me} /> : null}
      </header>

      <div className="leaderboard-prize">
        <span className="leaderboard-prize__icon" aria-hidden>
          🎁
        </span>
        <p className="leaderboard-prize__text">
          <strong className="leaderboard-prize__accent">Топ‑3</strong> в конце недели —
          подарок из витрины: Stars, бонус в лавке или подарок Telegram.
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
  const frame = equippedCosmeticByKind(e.equippedCosmetics, "frame");
  const title = equippedCosmeticByKind(e.equippedCosmetics, "title");

  return (
    <li>
      <button
        type="button"
        className="leaderboard-row leaderboard-row--btn"
        onClick={onOpen}
        aria-label={`Профиль: ${e.displayName}`}
      >
        <span className="leaderboard-row__rank">{e.rank}</span>
        <span className="leaderboard-row__avatar-slot">
          <UserPhotoAvatar
            className="leaderboard-row__avatar"
            name={e.displayName}
            photoUrl={e.photoUrl}
            frameId={frame?.id}
          />
        </span>
        <span className="leaderboard-row__meta">
          <span className="leaderboard-row__name">{e.displayName}</span>
          {title ? (
            <span className="leaderboard-row__title">
              {cosmeticLabelShort(title.title)}
            </span>
          ) : null}
        </span>
        <span className="leaderboard-row__score">
          {e.score.toLocaleString("ru-RU")}
        </span>
      </button>
    </li>
  );
}
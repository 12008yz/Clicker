import { useCallback, useEffect, useRef, useState } from "react";
import {
  leaderboardPrizesEnabled,
  type ClanLeaderboardResponse,
  type LeaderboardPeriod,
  type LeaderboardWeekEntry,
  type LeaderboardWeekResponse,
} from "@tapforge/shared";
import { fetchClanLeaderboard, fetchLeaderboard } from "../api";
import { PlayerProfileSheet } from "../components/profile/PlayerProfileSheet";
import { UserPhotoAvatar } from "../components/UserPhotoAvatar";
import { LeaderboardMeCard } from "../components/LeaderboardMeCard";
import {
  cosmeticLabelShort,
  equippedCosmeticByKind,
} from "../lib/equippedCosmetics";
import { WeeklyPodium } from "../components/WeeklyPodium";
import { LeaderboardWeeklyPrizeFlow } from "../components/LeaderboardWeeklyPrizeFlow";
import "./LeaderboardScreen.css";

const PERIOD_TABS: { id: LeaderboardPeriod; label: string }[] = [
  { id: "week", label: "Неделя" },
  { id: "month", label: "Месяц" },
  { id: "all", label: "Всё время" },
];

const COMMUNITY_CHAT_URL = "https://t.me/loveapp_tg";

function openCommunityChat(): void {
  const tg = window.Telegram?.WebApp;
  if (tg?.openTelegramLink) {
    tg.openTelegramLink(COMMUNITY_CHAT_URL);
    return;
  }
  window.open(COMMUNITY_CHAT_URL, "_blank", "noopener,noreferrer");
}

const PERIOD_TITLE: Record<LeaderboardPeriod, string> = {
  week: "Топ недели",
  month: "Топ месяца",
  all: "Топ за всё время",
};

const COMBO_PERIOD_LABEL: Record<LeaderboardPeriod, string> = {
  week: "за неделю",
  month: "за месяц",
  all: "за всё время",
};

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
  const [period, setPeriod] = useState<LeaderboardPeriod>("week");
  const [data, setData] = useState<LeaderboardWeekResponse | null>(null);
  const [clanData, setClanData] = useState<ClanLeaderboardResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const loadSeqRef = useRef(0);

  const load = useCallback(
    async (silent = false, periodArg = period) => {
      const seq = ++loadSeqRef.current;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const fresh = await fetchLeaderboard(token, periodArg);
        if (seq !== loadSeqRef.current) return;
        setData(fresh);
        setError(null);
      } catch {
        if (seq !== loadSeqRef.current) return;
        if (!silent) setError("leaderboard_load_failed");
      } finally {
        if (seq !== loadSeqRef.current) return;
        if (!silent) setLoading(false);
      }
      if (periodArg === "week") {
        void fetchClanLeaderboard(token)
          .then(setClanData)
          .catch(() => {
            /* кланы — фоном */
          });
      }
    },
    [token, period],
  );

  const wasActiveRef = useRef(false);

  useEffect(() => {
    void load(false, period);
  }, [load, period]);

  useEffect(() => {
    if (!active) {
      wasActiveRef.current = false;
      return;
    }
    if (!wasActiveRef.current) {
      wasActiveRef.current = true;
      return;
    }
    if (activityRevision <= 0 && tapQueueClear <= 0) return;
    const id = window.setTimeout(() => void load(true, period), 450);
    return () => clearTimeout(id);
  }, [active, activityRevision, tapQueueClear, load, period]);

  const openPlayer = (userId: string) => setSelectedUserId(userId);

  const refreshing = loading && data != null;
  const prizesEnabled = leaderboardPrizesEnabled(period);

  if (loading && !data) {
    return <p className="muted center">Загрузка топа…</p>;
  }

  if (error && !data) {
    return <p className="error center">{error}</p>;
  }

  if (!data) return null;

  const f = data.formula;
  const dataMatchesPeriod = (data.period ?? "week") === period;
  const showStale = refreshing || (!error && !dataMatchesPeriod);
  const rest = data.entries.filter((e) => e.rank > 3);
  return (
    <div
      className={`leaderboard-screen${
        showStale ? " leaderboard-screen--refreshing" : ""
      }`}
    >
      <header className="leaderboard-screen__head">
        <h2 className="screen-title leaderboard-screen__title">
          {PERIOD_TITLE[period]}
        </h2>
        <div
          className="leaderboard-period-tabs"
          role="tablist"
          aria-label="Период рейтинга"
        >
          {PERIOD_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={period === tab.id}
              className={`leaderboard-period-tabs__btn${
                period === tab.id ? " is-on" : ""
              }`}
              onClick={() => setPeriod(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {error && data ? (
          <p className="leaderboard-screen__refresh-error error small">
            {error}
          </p>
        ) : null}
        {data.me ? (
          <LeaderboardMeCard
            me={data.me}
            period={period}
            prizesEnabled={
              dataMatchesPeriod ? data.prizesEnabled : prizesEnabled
            }
          />
        ) : null}
      </header>

      <div
        className="leaderboard-screen__body"
        aria-busy={showStale}
        key={dataMatchesPeriod && !refreshing ? period : undefined}
      >
        {prizesEnabled ? (
          <div className="leaderboard-prize leaderboard-screen__swap">
            <span className="leaderboard-prize__icon" aria-hidden>
              🎁
            </span>
            <div className="leaderboard-prize__copy">
              <p className="leaderboard-prize__text">
                <strong className="leaderboard-prize__accent">Топ‑3</strong>{" "}
                {period === "month" ? (
                  <>
                    в конце месяца — подарок из витрины: Stars, бонус в лавке
                    или подарок Telegram.
                  </>
                ) : (
                  <>
                    в конце недели — призовой кейс здесь, во вкладке «Топ»:
                    подарки, Stars, GRAM, Premium или NFT, без золота. Чем выше
                    место, тем лучше шансы.
                  </>
                )}
              </p>
              {period === "week" ? (
                <button
                  type="button"
                  className="leaderboard-prize__chat-cta"
                  onClick={openCommunityChat}
                >
                  <span className="leaderboard-prize__chat-cta-icon" aria-hidden>
                    💬
                  </span>
                  <span className="leaderboard-prize__chat-cta-copy">
                    <span className="leaderboard-prize__chat-cta-title">
                      Наш чат сообщества
                    </span>
                    <span className="leaderboard-prize__chat-cta-sub">
                      @loveapp_tg · общение, новости и бонусы
                    </span>
                  </span>
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="leaderboard-alltime-note muted small leaderboard-screen__swap">
            Подарки разыгрываются только в топе недели и месяца. Здесь — общий
            рейтинг за всё время.
          </p>
        )}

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
            <li>
              Комбо-тиеры {COMBO_PERIOD_LABEL[period]} × {f.wCombo}
            </li>
          </ul>
          {f.note ? <p className="leaderboard-formula__note">{f.note}</p> : null}
        </details>

        {clanData && period === "week" && dataMatchesPeriod && (
          <section className="leaderboard-clans">
            <h3>Топ кланов</h3>
            {clanData.myClan && (
              <p className="leaderboard-screen__me">
                Твой клан:{" "}
                <strong>
                  {clanData.myClan.score.toLocaleString("ru-RU")}
                </strong>
                {clanData.myClan.rank != null
                  ? ` · ${clanData.myClan.rank} место`
                  : ""}
              </p>
            )}
            {clanData.entries.length === 0 ? (
              <p className="muted small">
                Кланов с активностью за неделю пока нет.
              </p>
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

      <PlayerProfileSheet
        token={token}
        userId={selectedUserId}
        onClose={() => setSelectedUserId(null)}
        onOpenMyProfile={onOpenMyProfile}
      />

      {active &&
      period === "week" &&
      dataMatchesPeriod &&
      data.pendingLeaderboardPrize ? (
        <LeaderboardWeeklyPrizeFlow
          token={token}
          pending={data.pendingLeaderboardPrize}
          onConsumed={() => void load(true, "week")}
        />
      ) : null}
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
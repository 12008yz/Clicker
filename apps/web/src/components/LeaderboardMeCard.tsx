import type { LeaderboardPeriod, LeaderboardWeekResponse } from "@tapforge/shared";
import "./LeaderboardMeCard.css";

type Me = NonNullable<LeaderboardWeekResponse["me"]>;

const PERIOD_EYEBROW: Record<LeaderboardPeriod, string> = {
  week: "Твоя неделя",
  month: "Твой месяц",
  all: "Твой рейтинг",
};

type Props = {
  me: Me;
  period: LeaderboardPeriod;
  prizesEnabled: boolean;
};

export function LeaderboardMeCard({ me, period, prizesEnabled }: Props) {
  const score = me.score.toLocaleString("ru-RU");
  const prizeBlocked =
    prizesEnabled &&
    me.prizeEligible === false &&
    me.excludedReason === "fraud" &&
    me.score > 0;
  const inPrizeZone =
    prizesEnabled && me.rank != null && me.rank <= 3;

  let rankValue: string;
  let rankCaption: string;
  if (me.rank != null) {
    rankValue = String(me.rank);
    rankCaption = "место в топе";
  } else if (me.score > 0) {
    rankValue = "50+";
    rankCaption = "вне списка топ‑50";
  } else if (me.excludedReason === "banned") {
    rankValue = "—";
    rankCaption = "аккаунт ограничен";
  } else {
    rankValue = "—";
    rankCaption = "тапай на главной";
  }

  return (
    <div
      className="leaderboard-me-card"
      aria-label={`Твоя позиция: ${PERIOD_EYEBROW[period]}`}
    >
      <div className="leaderboard-me-card__sheen" aria-hidden />
      <div className="leaderboard-me-card__head">
        <span className="leaderboard-me-card__eyebrow">
          {PERIOD_EYEBROW[period]}
        </span>
        <div className="leaderboard-me-card__badges">
          {inPrizeZone ? (
            <span className="leaderboard-me-card__pill leaderboard-me-card__pill--hot">
              в зоне приза
            </span>
          ) : null}
          {prizeBlocked ? (
            <span
              className={`leaderboard-me-card__pill${
                inPrizeZone
                  ? " leaderboard-me-card__pill--warn"
                  : ""
              }`}
            >
              {inPrizeZone ? "приз заблокирован" : "без приза"}
            </span>
          ) : null}
        </div>
      </div>
      {inPrizeZone && prizeBlocked ? (
        <p className="leaderboard-me-card__note muted small">
          Место в топе есть, но розыгрыш недоступен из‑за античита. Очки в рейтинге
          остаются.
        </p>
      ) : null}
      <div className="leaderboard-me-card__metrics">
        <div className="leaderboard-me-card__metric">
          <span className="leaderboard-me-card__value leaderboard-me-card__value--rank">
            {rankValue}
          </span>
          <span className="leaderboard-me-card__caption">{rankCaption}</span>
        </div>
        <div className="leaderboard-me-card__metric">
          <span className="leaderboard-me-card__value leaderboard-me-card__value--score">
            {score}
          </span>
          <span className="leaderboard-me-card__caption">очков активности</span>
        </div>
      </div>
    </div>
  );
}
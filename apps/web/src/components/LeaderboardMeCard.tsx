import type { LeaderboardWeekResponse } from "@tapforge/shared";
import "./LeaderboardMeCard.css";

type Me = NonNullable<LeaderboardWeekResponse["me"]>;

type Props = {
  me: Me;
};

export function LeaderboardMeCard({ me }: Props) {
  const score = me.score.toLocaleString("ru-RU");
  const noPrize =
    me.prizeEligible === false && me.excludedReason === "fraud" && me.score > 0;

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
    <div className="leaderboard-me-card" aria-label="Твоя позиция в топе недели">
      <div className="leaderboard-me-card__sheen" aria-hidden />
      <div className="leaderboard-me-card__head">
        <span className="leaderboard-me-card__eyebrow">Твоя неделя</span>
        {noPrize ? (
          <span className="leaderboard-me-card__pill">без приза</span>
        ) : me.rank != null && me.rank <= 3 ? (
          <span className="leaderboard-me-card__pill leaderboard-me-card__pill--hot">
            в зоне приза
          </span>
        ) : null}
      </div>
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
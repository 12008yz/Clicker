import type { ReferralLinkResponse, ReferralMeResponse } from "@tapforge/shared";

type Props = {
  link: ReferralLinkResponse | null;
  stats: ReferralMeResponse | null;
  shareBusy: boolean;
  shareError: string | null;
  copyHint: string | null;
  onShare: () => void;
  onCopyLink: () => void;
};

function inviteStatusLabel(
  entry: ReferralMeResponse["invites"][0],
  streakNeed: number,
): string {
  if (entry.status === "rewarded") return "Награда получена";
  if (entry.status === "qualified") return "Условие выполнено";
  if (entry.streakDays > 0) {
    return `Серия ${entry.streakDays}/${streakNeed} дн.`;
  }
  return "Ещё не играет";
}

function formatJoined(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return "";
  }
}

export function ProfileInvitePanel({
  link,
  stats,
  shareBusy,
  shareError,
  copyHint,
  onShare,
  onCopyLink,
}: Props) {
  if (!link) {
    return <p className="muted small">Загрузка…</p>;
  }

  const streakNeed = stats?.rewardStreakDays ?? 3;
  const rewardTitle = stats?.rewardTitle ?? "Рамка: Союзник";

  return (
    <div className="profile-invite">
      <div className="profile-invite__reward glass-card">
        <p className="profile-invite__reward-title">{rewardTitle}</p>
        <p className="muted small">
          Когда друг наберёт серию {streakNeed} дня подряд. До{" "}
          {stats?.rewardsMaxPerMonth ?? 20} наград в месяц.
        </p>
        {stats ? (
          <p className="profile-invite__summary small">
            Приглашено: <strong>{stats.invitedTotal}</strong>
            {" · "}
            Награды в этом месяце:{" "}
            <strong>
              {stats.rewardsThisMonth}/{stats.rewardsMaxPerMonth}
            </strong>
          </p>
        ) : null}
      </div>

      <div className="profile-invite__actions">
        <button
          type="button"
          className="btn-primary profile-invite__btn"
          disabled={shareBusy}
          onClick={onShare}
        >
          {shareBusy ? "Готовим…" : "Поделиться в Telegram"}
        </button>
        <button
          type="button"
          className="btn-ghost profile-invite__btn"
          onClick={onCopyLink}
        >
          Скопировать ссылку
        </button>
      </div>
      {copyHint ? (
        <p className="profile-invite__copy-hint small" role="status">
          {copyHint}
        </p>
      ) : null}
      {shareError ? (
        <p className="error small" role="alert">
          {shareError}
        </p>
      ) : null}

      <h3 className="profile-invite__list-title">Твои друзья</h3>
      {stats == null ? (
        <p className="muted small">Загрузка списка…</p>
      ) : stats.invites.length === 0 ? (
        <p className="muted small profile-invite__empty">
          Пока никто не перешёл по ссылке. Отправь приглашение в чат.
        </p>
      ) : (
        <ul className="profile-invite__list">
          {stats.invites.map((entry) => (
            <li key={entry.id} className="profile-invite__row glass-card">
              <div className="profile-invite__row-main">
                <span className="profile-invite__name">{entry.displayName}</span>
                <span className="muted small">
                  с {formatJoined(entry.joinedAt)}
                </span>
              </div>
              <span
                className={`profile-invite__status profile-invite__status--${entry.status}`}
              >
                {inviteStatusLabel(entry, streakNeed)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
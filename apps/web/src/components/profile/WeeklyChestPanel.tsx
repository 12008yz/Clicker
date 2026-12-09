import "./WeeklyChestPanel.css";

/** Прозрачный PNG (фон вырезан с case-premium). Не case-premium.png — там чёрная подложка. */
const WEEKLY_CASE_ART = `${import.meta.env.BASE_URL}promo/case-weekly-nobg.png`;

type Props = {
  progress: number;
  target: number;
  progressPct: number;
  canClaim: boolean;
  claimed: boolean;
  busy: boolean;
  shaking: boolean;
  error: string | null;
  onOpen: () => void;
  formatClicks: (n: number) => string;
};

export function WeeklyChestPanel({
  progress,
  target,
  progressPct,
  canClaim,
  claimed,
  busy,
  shaking,
  error,
  onOpen,
  formatClicks,
}: Props) {
  const ready = canClaim && !claimed;
  const pctLabel = Math.min(100, Math.round(progressPct));

  return (
    <div className="weekly-chest-casino">
      <div
        className={[
          "weekly-chest-casino__card",
          ready ? "weekly-chest-casino__card--ready" : "",
          shaking ? "weekly-chest-casino__card--shake" : "",
          claimed ? "weekly-chest-casino__card--claimed" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="weekly-chest-casino__glow" aria-hidden />
        <div className="weekly-chest-casino__rim" aria-hidden />
        <p className="weekly-chest-casino__eyebrow">VIP · Сундук недели</p>

        <div className="weekly-chest-casino__stage">
          <img
            className="weekly-chest-casino__art"
            src={WEEKLY_CASE_ART}
            alt=""
            width={200}
            height={200}
            decoding="async"
            draggable={false}
          />
        </div>

        <div className="weekly-chest-casino__meter">
          <div className="weekly-chest-casino__nums">
            <span className="weekly-chest-casino__count">
              {formatClicks(progress)}
              <span className="weekly-chest-casino__sep">/</span>
              {formatClicks(target)}
            </span>
            <span className="weekly-chest-casino__unit">кликов</span>
          </div>
          <div className="weekly-chest-casino__bar" role="progressbar" aria-valuenow={pctLabel} aria-valuemin={0} aria-valuemax={100}>
            <div
              className="weekly-chest-casino__bar-fill"
              style={{ width: `${pctLabel}%` }}
            />
            <div className="weekly-chest-casino__bar-shine" aria-hidden />
          </div>
        </div>
      </div>

      {error ? (
        <p className="weekly-chest-casino__error error small" role="alert">
          {error}
        </p>
      ) : null}

      {claimed ? (
        <p className="weekly-chest-casino__done muted small">
          Открыт на этой неделе — возвращайся в понедельник.
        </p>
      ) : (
        <button
          type="button"
          className="weekly-chest-casino__cta btn-game"
          disabled={!canClaim || busy}
          onClick={onOpen}
        >
          {busy ? "Открываем…" : ready ? "Открыть сундук" : `${pctLabel}% готово`}
        </button>
      )}
    </div>
  );
}
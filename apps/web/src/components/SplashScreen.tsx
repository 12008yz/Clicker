import { APP_NAME } from "@tapforge/shared";
import "./SplashScreen.css";

type Props = {
  progress?: number;
};

export function SplashScreen({ progress }: Props) {
  const indeterminate = progress == null;
  const pct = indeterminate
    ? undefined
    : Math.max(0, Math.min(100, progress));

  return (
    <div className="splash">
      <div className="splash__brand">
        <h1 className="splash__title">{APP_NAME}</h1>
        <div
          className="splash__loader"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={indeterminate ? undefined : pct}
          aria-label={indeterminate ? "Загрузка" : `Загрузка ${pct}%`}
          aria-busy={indeterminate ? true : undefined}
        >
          <div
            className={`splash__fill${indeterminate ? " splash__fill--indeterminate" : ""}`}
            style={pct != null ? { width: `${pct}%` } : undefined}
          />
        </div>
      </div>
    </div>
  );
}
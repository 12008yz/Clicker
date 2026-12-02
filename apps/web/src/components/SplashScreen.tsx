import { APP_NAME } from "@tapforge/shared";
import "./SplashScreen.css";

type Props = {
  progress?: number;
};

export function SplashScreen({ progress = 72 }: Props) {
  const pct = Math.max(0, Math.min(100, progress));
  return (
    <div className="splash">
      <div className="splash__glow" aria-hidden />
      <div className="splash__art" aria-hidden>
        <img
          className="splash__hero"
          src={`${import.meta.env.BASE_URL}forge-hero.jpg`}
          alt=""
        />
      </div>
      <h1 className="splash__title">{APP_NAME}</h1>
      <p className="splash__tag">Кузница · чипы · техника</p>
      <div className="splash__bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="splash__fill" style={{ width: `${pct}%` }} />
      </div>
      <p className="splash__hint">Загрузка кузницы… {pct}%</p>
    </div>
  );
}

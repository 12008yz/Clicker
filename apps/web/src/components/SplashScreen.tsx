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
        <svg viewBox="0 0 200 200" className="splash__svg">
          <defs>
            <radialGradient id="splashCore" cx="50%" cy="55%" r="45%">
              <stop offset="0%" stopColor="#ffb347" stopOpacity="0.9" />
              <stop offset="55%" stopColor="#ff6b35" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#7b61ff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="100" cy="108" r="62" fill="url(#splashCore)" />
          <rect
            x="72"
            y="58"
            width="56"
            height="48"
            rx="10"
            fill="#2a2a38"
            stroke="#7b61ff"
            strokeWidth="3"
          />
          <circle cx="88" cy="78" r="5" fill="#5eead4" />
          <circle cx="112" cy="78" r="5" fill="#5eead4" />
          <path
            d="M128 70 L156 48 L162 58 L138 78 Z"
            fill="#ffb93a"
            stroke="#c98b1a"
            strokeWidth="2"
          />
          <ellipse
            cx="100"
            cy="138"
            rx="38"
            ry="12"
            fill="#3a3a48"
            stroke="#8b8ba3"
            strokeWidth="2"
          />
          <rect x="78" y="118" width="44" height="18" rx="4" fill="#4a4a58" />
        </svg>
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

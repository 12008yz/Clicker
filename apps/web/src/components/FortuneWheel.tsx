import { LOOT_WHEEL_SEGMENTS } from "@tapforge/shared";
import "./FortuneWheel.css";

const SEGMENTS = LOOT_WHEEL_SEGMENTS;

type Props = {
  highlightIndex: number | null;
  spinning: boolean;
};

export function FortuneWheel({ highlightIndex, spinning }: Props) {
  const n = SEGMENTS.length;
  const slice = 360 / n;
  const stops = SEGMENTS.map((_, i) => {
    const hue = i % 2 === 0 ? "#243f78" : "#3d2878";
    const start = i * slice;
    const end = (i + 1) * slice;
    return `${hue} ${start}deg ${end}deg`;
  }).join(", ");

  const targetDeg =
    highlightIndex == null
      ? 0
      : -(highlightIndex * slice + slice / 2 + 360 * 6);

  return (
    <div className="fortune-wheel">
      <p className="fortune-wheel__pin" aria-hidden>
        ▼
      </p>
      <div
        className={`fortune-wheel__disc${spinning ? " fortune-wheel__disc--spin" : ""}${
          highlightIndex != null && !spinning
            ? " fortune-wheel__disc--settled"
            : ""
        }`}
        style={{
          background: `conic-gradient(from -${slice / 2}deg, ${stops})`,
          ...(!spinning && highlightIndex != null
            ? { transform: `rotate(${targetDeg}deg)` }
            : {}),
        }}
      >
        {SEGMENTS.map((seg, i) => (
          <span
            key={seg.id}
            className={`fortune-wheel__label${
              !spinning && highlightIndex === i ? " fortune-wheel__label--on" : ""
            }`}
            style={{
              transform: `rotate(${i * slice + slice / 2}deg) translate(-50%, -118px)`,
            }}
          >
            <span aria-hidden>{seg.emoji}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
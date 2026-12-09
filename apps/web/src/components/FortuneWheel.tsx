import { useEffect, useRef, useState } from "react";
import { LOOT_WHEEL_SEGMENTS } from "@tapforge/shared";
import { LootRewardGlyph } from "./LootRewardGlyph";
import "./FortuneWheel.css";

const WHEEL_SPIN_MS = 4200;

const SEGMENTS = LOOT_WHEEL_SEGMENTS;

export type WheelSpinRequest = {
  index: number;
  nonce: number;
};

type Props = {
  highlightIndex: number | null;
  spinRequest: WheelSpinRequest | null;
  onSettled?: () => void;
};

function spinTargetRotation(
  current: number,
  index: number,
  extraTurns = 3,
): number {
  const slice = 360 / SEGMENTS.length;
  const land = -(index * slice + slice / 2);
  const minDelta = extraTurns * 360;
  let target = land;
  while (target >= current - minDelta) {
    target -= 360;
  }
  const landMod = ((land % 360) + 360) % 360;
  while (((target % 360) + 360) % 360 !== landMod) {
    target -= 360;
  }
  return target;
}

export function FortuneWheel({
  highlightIndex,
  spinRequest,
  onSettled,
}: Props) {
  const n = SEGMENTS.length;
  const slice = 360 / n;
  const rotationRef = useRef(0);
  const discRef = useRef<HTMLDivElement>(null);
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;

  const [rotation, setRotation] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  const stops = SEGMENTS.map((_, i) => {
    const hue = i % 2 === 0 ? "#243f78" : "#3d2878";
    const start = i * slice;
    const end = (i + 1) * slice;
    return `${hue} ${start}deg ${end}deg`;
  }).join(", ");

  useEffect(() => {
    if (spinRequest == null) return;
    const disc = discRef.current;
    if (!disc) return;

    const from = rotationRef.current;
    const target = spinTargetRotation(from, spinRequest.index);
    let finished = false;
    let spinStartedAt = 0;
    let fallbackTimer = 0;
    let listenerAttached = false;

    const finish = () => {
      if (finished) return;
      if (
        spinStartedAt > 0 &&
        performance.now() - spinStartedAt < WHEEL_SPIN_MS - 250
      ) {
        return;
      }
      finished = true;
      rotationRef.current = target;
      setRotation(target);
      setIsAnimating(false);
      disc.style.transition = "none";
      disc.style.transform = `rotate(${target}deg)`;
      onSettledRef.current?.();
    };

    const onEnd = (ev: TransitionEvent) => {
      if (ev.target !== disc) return;
      if (ev.propertyName !== "transform") return;
      finish();
    };

    const attachSpin = () => {
      if (listenerAttached) return;
      listenerAttached = true;
      disc.addEventListener("transitionend", onEnd);
      spinStartedAt = performance.now();
      disc.style.transition =
        `transform ${WHEEL_SPIN_MS}ms cubic-bezier(0.12, 0.75, 0.08, 1)`;
      disc.style.transform = `rotate(${target}deg)`;
      fallbackTimer = window.setTimeout(finish, WHEEL_SPIN_MS + 400);
    };

    setIsAnimating(true);
    disc.style.transition = "none";
    disc.style.transform = `rotate(${from}deg)`;
    void disc.offsetHeight;

    let raf = 0;
    raf = requestAnimationFrame(() => {
      requestAnimationFrame(attachSpin);
    });

    return () => {
      cancelAnimationFrame(raf);
      if (listenerAttached) {
        disc.removeEventListener("transitionend", onEnd);
      }
      window.clearTimeout(fallbackTimer);
    };
  }, [spinRequest]);

  const showHighlight =
    highlightIndex != null && spinRequest == null && !isAnimating;

  return (
    <div className="fortune-wheel">
      <p className="fortune-wheel__pin" aria-hidden>
        ▼
      </p>
      <div
        ref={discRef}
        className={`fortune-wheel__disc${
          showHighlight ? " fortune-wheel__disc--settled" : ""
        }${isAnimating ? " fortune-wheel__disc--animating" : ""}`}
        style={{
          background: `conic-gradient(from -${slice / 2}deg, ${stops})`,
          ...(!isAnimating ? { transform: `rotate(${rotation}deg)` } : {}),
        }}
      >
        {SEGMENTS.map((seg, i) => (
          <span
            key={seg.id}
            className={`fortune-wheel__label${
              showHighlight && highlightIndex === i
                ? " fortune-wheel__label--on"
                : ""
            }`}
            style={{
              transform: `rotate(${i * slice + slice / 2}deg) translate(-50%, -118px)`,
            }}
          >
            <span className="fortune-wheel__label-glyph" aria-hidden>
              <LootRewardGlyph reward={seg} size="sm" />
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
import { useEffect, useRef, useState } from "react";
import {
  COMBO_GAP_RESET_MS,
  type ComboState,
} from "@tapforge/shared";

const LERP = 0.12;

/** Показывает множитель плавно: растёт, не падает между тапами, сброс после паузы. */
export function useComboDisplay(combo: ComboState, tapSeq: number) {
  const [displayMult, setDisplayMult] = useState(1);
  const [visible, setVisible] = useState(false);
  const peakRef = useRef(1);
  const targetRef = useRef(1);
  const streakRef = useRef(combo.streak);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const serverReset =
      combo.streak < streakRef.current ||
      (combo.streak <= 1 && combo.mult <= 1.001 && peakRef.current > 1.001);

    if (serverReset) {
      peakRef.current = combo.mult;
      targetRef.current = combo.mult;
      if (combo.mult <= 1.001) {
        setDisplayMult(1);
      }
    } else if (combo.mult > peakRef.current) {
      peakRef.current = combo.mult;
      targetRef.current = Math.max(targetRef.current, combo.mult);
    }
    streakRef.current = combo.streak;

    if (combo.tier > 0 || targetRef.current > 1.001) {
      setVisible(true);
    }
  }, [combo.mult, combo.tier, combo.streak]);

  useEffect(() => {
    if (tapSeq === 0) return;

    setVisible(true);

    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      setVisible(false);
      peakRef.current = 1;
      targetRef.current = 1;
      setDisplayMult(1);
    }, COMBO_GAP_RESET_MS);

    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [tapSeq]);

  useEffect(() => {
    const step = () => {
      setDisplayMult((prev) => {
        const target = targetRef.current;
        if (Math.abs(target - prev) < 0.002) return target;
        return prev + (target - prev) * LERP;
      });
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return { displayMult, visible };
}

export function comboBadgeColor(mult: number): string {
  const t = Math.max(0, Math.min(1, (mult - 1) / 0.3));
  const stops = [
    { r: 110, g: 231, b: 183 },
    { r: 251, g: 191, b: 36 },
    { r: 251, g: 146, b: 60 },
    { r: 244, g: 114, b: 182 },
  ];
  const seg = t * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(seg));
  const f = seg - i;
  const a = stops[i]!;
  const b = stops[i + 1]!;
  const r = Math.round(a.r + (b.r - a.r) * f);
  const g = Math.round(a.g + (b.g - a.g) * f);
  const bl = Math.round(a.b + (b.b - a.b) * f);
  return `rgb(${r}, ${g}, ${bl})`;
}
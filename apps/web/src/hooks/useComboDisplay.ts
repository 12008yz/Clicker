import { useEffect, useRef, useState } from "react";
import {
  COMBO_GAP_RESET_MS,
  COMBO_MAX_MULT,
  comboMomentumMult,
  type ComboState,
} from "@tapforge/shared";

const LERP = 0.12;

/** Показывает множитель плавно: растёт, не падает между тапами, сброс после паузы. */
export function useComboDisplay(combo: ComboState, tapSeq: number) {
  const [displayMult, setDisplayMult] = useState(1);
  const displayRef = useRef(1);
  const [visible, setVisible] = useState(false);
  const peakRef = useRef(1);
  const targetRef = useRef(1);
  const streakRef = useRef(combo.streak);
  const sessionStreakRef = useRef(0);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);

  const setDisplay = (value: number) => {
    displayRef.current = value;
    setDisplayMult(value);
  };

  useEffect(() => {
    const prevStreak = streakRef.current;
    streakRef.current = combo.streak;

    const serverReset =
      combo.streak < prevStreak ||
      (combo.streak <= 1 && combo.mult <= 1.001 && peakRef.current > 1.02);

    if (serverReset) {
      sessionStreakRef.current = combo.streak;
      const next = comboMomentumMult(combo.streak);
      peakRef.current = next;
      targetRef.current = next;
      setDisplay(next);
      if (combo.streak <= 0 && combo.tier === 0) {
        setVisible(false);
      }
    } else if (combo.streak > sessionStreakRef.current) {
      sessionStreakRef.current = combo.streak;
    }

    const visual = comboMomentumMult(sessionStreakRef.current);
    if (!serverReset) {
      peakRef.current = Math.max(peakRef.current, visual, combo.mult);
      targetRef.current = Math.max(targetRef.current, visual);
    }

    if (
      tapSeq > 0 &&
      (combo.tier > 0 || sessionStreakRef.current > 0) &&
      targetRef.current > 1.001
    ) {
      setVisible(true);
    }
  }, [combo.mult, combo.tier, combo.streak, tapSeq]);

  useEffect(() => {
    if (tapSeq === 0) return;

    sessionStreakRef.current += 1;
    const visual = comboMomentumMult(sessionStreakRef.current);
    targetRef.current = Math.max(targetRef.current, visual);
    setVisible(true);

    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(() => {
      setVisible(false);
      peakRef.current = 1;
      targetRef.current = 1;
      sessionStreakRef.current = 0;
      setDisplay(1);
    }, COMBO_GAP_RESET_MS);

    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [tapSeq]);

  useEffect(() => {
    let alive = true;

    const step = () => {
      if (!alive) return;
      const target = targetRef.current;
      const prev = displayRef.current;
      if (Math.abs(target - prev) < 0.002) {
        setDisplay(target);
        rafRef.current = null;
        return;
      }
      const next = prev + (target - prev) * LERP;
      setDisplay(next);
      rafRef.current = requestAnimationFrame(step);
    };

    if (Math.abs(targetRef.current - displayRef.current) >= 0.002) {
      rafRef.current = requestAnimationFrame(step);
    }

    return () => {
      alive = false;
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [combo.mult, combo.streak, tapSeq]);

  return { displayMult, visible };
}

export function comboBadgeColor(mult: number): string {
  const t = Math.max(0, Math.min(1, (mult - 1) / (COMBO_MAX_MULT - 1)));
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
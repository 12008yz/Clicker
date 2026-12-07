import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type { SlotSymbolId } from "@tapforge/shared";
import { SLOT_SYMBOLS } from "@tapforge/shared";
import { SlotSymbol } from "./SlotSymbol";
import "./SlotReel.css";

const ALL_IDS = SLOT_SYMBOLS.map((s) => s.id);
const STRIP_PAD = 22;
const CELL_PX = 62;

type Props = {
  column: SlotSymbolId[];
  spinKey: number;
  columnIndex: number;
  durationMs: number;
  winRows: number[];
  onColumnStopped?: () => void;
};

function buildStrip(target: SlotSymbolId[], rnd: () => number): SlotSymbolId[] {
  const strip: SlotSymbolId[] = [];
  for (let i = 0; i < STRIP_PAD; i++) {
    strip.push(ALL_IDS[Math.floor(rnd() * ALL_IDS.length)]!);
  }
  return strip.concat(target);
}

export function SlotReel({
  column,
  spinKey,
  columnIndex,
  durationMs,
  winRows,
  onColumnStopped,
}: Props) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [strip, setStrip] = useState<SlotSymbolId[]>(() => column);
  const [offset, setOffset] = useState(0);
  const [settled, setSettled] = useState(true);
  const onStopRef = useRef(onColumnStopped);
  const doneRef = useRef(false);
  onStopRef.current = onColumnStopped;

  const visibleTarget = useMemo(() => column, [column]);

  useEffect(() => {
    if (spinKey <= 0) return;

    const rnd = () => {
      const x = Math.sin(spinKey * 997 + columnIndex * 131) * 10000;
      return x - Math.floor(x);
    };

    const nextStrip = buildStrip(visibleTarget, rnd);
    const landOffset = (nextStrip.length - 3) * CELL_PX;

    doneRef.current = false;
    setStrip(nextStrip);
    setSettled(false);
    setOffset(0);

    const stripEl = stripRef.current;
    if (!stripEl) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const complete = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      setSettled(true);
      onStopRef.current?.();
    };

    if (reduced) {
      setOffset(landOffset);
      complete();
      return;
    }

    stripEl.style.transition = "none";
    stripEl.style.transform = "translate3d(0, 0, 0)";

    const start = window.requestAnimationFrame(() => {
      stripEl.style.transition = `transform ${durationMs}ms cubic-bezier(0.14, 0.85, 0.18, 1)`;
      stripEl.style.transform = `translate3d(0, ${-landOffset}px, 0)`;
      setOffset(landOffset);
    });

    const onEnd = (e: TransitionEvent) => {
      if (e.propertyName !== "transform") return;
      complete();
    };

    stripEl.addEventListener("transitionend", onEnd, { once: true });

    const fallback = window.setTimeout(complete, durationMs + 120);

    return () => {
      window.cancelAnimationFrame(start);
      window.clearTimeout(fallback);
      stripEl.removeEventListener("transitionend", onEnd);
    };
  }, [spinKey, columnIndex, durationMs, visibleTarget]);

  return (
    <div
      className={`slot-reel${settled ? "" : " slot-reel--spinning"}`}
      style={{ "--slot-cell-h": `${CELL_PX}px` } as CSSProperties}
    >
      <div className="slot-reel__mask">
        <div
          ref={stripRef}
          className="slot-reel__strip"
          style={{ transform: `translate3d(0, ${-offset}px, 0)` }}
        >
          {strip.map((id, i) => {
            const rowInWindow = i - (strip.length - 3);
            const isVisible =
              settled && rowInWindow >= 0 && rowInWindow < 3;
            const win =
              isVisible && winRows.includes(rowInWindow as 0 | 1 | 2);
            return (
              <div
                key={`${spinKey}-${i}-${id}`}
                className={`slot-reel__cell${win ? " slot-reel__cell--win" : ""}`}
              >
                <SlotSymbol id={id} size="md" />
              </div>
            );
          })}
        </div>
        <div className="slot-reel__sheen" aria-hidden />
      </div>
    </div>
  );
}
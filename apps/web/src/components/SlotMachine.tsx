import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SlotGrid } from "@tapforge/shared";
import { SLOT_LINE_PAYOUTS, SLOT_ROWS, SLOT_SYMBOLS } from "@tapforge/shared";
import { SlotReel } from "./SlotReel";
import { SlotSymbol } from "./SlotSymbol";
import "./SlotMachine.css";

const ALL_IDS = SLOT_SYMBOLS.map((s) => s.id);

export type SlotSpinReveal = {
  grid: SlotGrid;
  winningRows: number[];
  nonce: number;
};

type Props = {
  spinReveal: SlotSpinReveal | null;
  onSettled?: () => void;
};

function randomGrid(): SlotGrid {
  return Array.from({ length: 3 }, () =>
    Array.from({ length: SLOT_ROWS }, () =>
      ALL_IDS[Math.floor(Math.random() * ALL_IDS.length)]!,
    ),
  );
}

const REEL_DURATIONS = [1600, 2050, 2500];

export function SlotMachine({ spinReveal, onSettled }: Props) {
  const [display, setDisplay] = useState<SlotGrid>(() => randomGrid());
  const [spinKey, setSpinKey] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winRows, setWinRows] = useState<number[]>([]);
  const pendingReveal = useRef<SlotSpinReveal | null>(null);
  const stoppedCols = useRef(0);
  const finishingRef = useRef(false);
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;

  const finishSpin = useCallback(() => {
    if (finishingRef.current) return;
    const reveal = pendingReveal.current;
    if (!reveal) return;
    finishingRef.current = true;
    setWinRows(reveal.winningRows);
    setSpinning(false);
    pendingReveal.current = null;
    window.setTimeout(() => {
      onSettledRef.current?.();
      finishingRef.current = false;
    }, 320);
  }, []);

  const onColumnStopped = useCallback(() => {
    stoppedCols.current += 1;
    if (stoppedCols.current >= 3) {
      finishSpin();
    }
  }, [finishSpin]);

  useEffect(() => {
    if (spinReveal == null) return;

    pendingReveal.current = spinReveal;
    finishingRef.current = false;
    setDisplay(spinReveal.grid);
    setSpinning(true);
    setWinRows([]);
    stoppedCols.current = 0;
    setSpinKey(spinReveal.nonce);
  }, [spinReveal?.nonce, spinReveal]);

  const paytable = useMemo(
    () =>
      SLOT_SYMBOLS.filter((s) => s.id !== "bonus").map((meta) => ({
        meta,
        mult: SLOT_LINE_PAYOUTS[meta.id as keyof typeof SLOT_LINE_PAYOUTS],
      })),
    [],
  );

  return (
    <div className="slot-machine">
      <div
        className={`slot-machine__cabinet game-panel${spinning ? " slot-machine__cabinet--spinning" : ""}${winRows.length > 0 ? " slot-machine__cabinet--celebrate" : ""}`}
      >
        <div className="slot-machine__glow" aria-hidden />
        <div className="slot-machine__top-lights" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <div className="slot-machine__window">
          <div className="slot-machine__reels">
            {[0, 1, 2].map((col) => (
              <SlotReel
                key={col}
                columnIndex={col}
                column={display[col]!}
                spinKey={spinKey}
                durationMs={REEL_DURATIONS[col]!}
                winRows={winRows}
                onColumnStopped={onColumnStopped}
              />
            ))}
          </div>
          <div className="slot-machine__paylines" aria-hidden>
            <span className="slot-machine__payline" />
            <span className="slot-machine__payline slot-machine__payline--mid" />
            <span className="slot-machine__payline slot-machine__payline--bot" />
          </div>
          <span className="slot-machine__frame" aria-hidden />
        </div>
      </div>

      <div className="slot-machine__paytable">
        <p className="slot-machine__paytable-title">Три в ряд — множитель награды</p>
        <ul className="slot-machine__paytable-list">
          {paytable.map(({ meta, mult }) => (
            <li key={meta.id}>
              <SlotSymbol id={meta.id} size="sm" />
              <span>{meta.shortLabel}</span>
              <strong>×{mult}</strong>
            </li>
          ))}
        </ul>
        <p className="slot-machine__paytable-hint muted">
          ⭐ 3+ бонуса на поле — бонус-круг с сундуками. Огонь (Wild) заменяет символы.
        </p>
      </div>
    </div>
  );
}
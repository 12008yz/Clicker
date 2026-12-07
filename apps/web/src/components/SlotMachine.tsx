import { useEffect, useMemo, useRef, useState } from "react";
import type { SlotGrid, SlotSymbolId } from "@tapforge/shared";
import { SLOT_LINE_PAYOUTS, SLOT_ROWS, SLOT_SYMBOLS } from "@tapforge/shared";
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

function randomCell(): SlotSymbolId {
  return ALL_IDS[Math.floor(Math.random() * ALL_IDS.length)]!;
}

function blankGrid(): SlotGrid {
  return Array.from({ length: 3 }, () =>
    Array.from({ length: SLOT_ROWS }, () => randomCell()),
  );
}

const REEL_STOP_MS = [700, 1100, 1500];
const SPIN_TOTAL_MS = 1650;

export function SlotMachine({ spinReveal, onSettled }: Props) {
  const [display, setDisplay] = useState<SlotGrid>(() => blankGrid());
  const [spinning, setSpinning] = useState(false);
  const [stoppedCols, setStoppedCols] = useState(0);
  const [winRows, setWinRows] = useState<number[]>([]);
  const tickerRef = useRef<number | null>(null);
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;

  useEffect(() => {
    if (spinReveal == null) return;

    setSpinning(true);
    setStoppedCols(0);
    setWinRows([]);

    tickerRef.current = window.setInterval(() => {
      setDisplay(blankGrid());
    }, 80);

    const target = spinReveal.grid;
    const stops: number[] = [];

    for (let c = 0; c < 3; c++) {
      stops.push(
        window.setTimeout(() => {
          setDisplay((prev) => {
            const next = prev.map((col, ci) =>
              ci === c ? target[c]! : [...col],
            ) as SlotGrid;
            return next;
          });
          setStoppedCols(c + 1);
        }, REEL_STOP_MS[c]),
      );
    }

    const finish = window.setTimeout(() => {
      if (tickerRef.current != null) {
        window.clearInterval(tickerRef.current);
        tickerRef.current = null;
      }
      setDisplay(target);
      setSpinning(false);
      setWinRows(spinReveal.winningRows);
      onSettledRef.current?.();
    }, SPIN_TOTAL_MS);

    return () => {
      stops.forEach((t) => window.clearTimeout(t));
      window.clearTimeout(finish);
      if (tickerRef.current != null) {
        window.clearInterval(tickerRef.current);
        tickerRef.current = null;
      }
    };
  }, [spinReveal?.nonce]);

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
        className={`slot-machine__cabinet game-panel${spinning ? " slot-machine__cabinet--spinning" : ""}`}
      >
        <div className="slot-machine__top-lights" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <div className="slot-machine__mascot" aria-hidden>
          <span className="slot-machine__mascot-head" />
          <span className="slot-machine__mascot-body" />
        </div>
        <div className="slot-machine__window">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className={`slot-machine__row${winRows.includes(row) ? " slot-machine__row--win" : ""}`}
            >
              {[0, 1, 2].map((col) => {
                const sym = display[col]![row]!;
                const colLive = spinning && col >= stoppedCols;
                return (
                  <div
                    key={`${col}-${row}`}
                    className={`slot-machine__cell${colLive ? " slot-machine__cell--blur" : ""}`}
                  >
                    <SlotSymbol id={sym} size="md" />
                  </div>
                );
              })}
            </div>
          ))}
          <div className="slot-machine__paylines" aria-hidden>
            <span className="slot-machine__payline" />
            <span className="slot-machine__payline slot-machine__payline--mid" />
            <span className="slot-machine__payline slot-machine__payline--bot" />
          </div>
        </div>
      </div>

      <div className="slot-machine__paytable">
        <p className="slot-machine__paytable-title">Три в ряд — множитель ставки</p>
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
import { useLayoutEffect, useRef, useState } from "react";
import type { LootReward } from "@tapforge/shared";
import "./CaseOpenRoulette.css";

const SLOT_W = 76;
const SLOT_GAP = 8;
const SPIN_MS = 3800;

type Props = {
  items: LootReward[];
  winIndex: number;
  onSettled: () => void;
};

export function CaseOpenRoulette({ items, winIndex, onSettled }: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const [ready, setReady] = useState(false);
  const [settled, setSettled] = useState(false);
  const settledOnce = useRef(false);
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const center = viewport.clientWidth / 2;
    const stride = SLOT_W + SLOT_GAP;
    const target = winIndex * stride + SLOT_W / 2 - center;

    setOffset(0);
    setReady(false);
    setSettled(false);
    settledOnce.current = false;

    const raf = requestAnimationFrame(() => {
      setReady(true);
      setOffset(target);
    });

    const t = window.setTimeout(() => {
      if (settledOnce.current) return;
      settledOnce.current = true;
      setSettled(true);
      onSettledRef.current();
    }, SPIN_MS + 120);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [items, winIndex]);

  return (
    <div className="case-roulette" role="presentation" aria-busy={!settled}>
      <p className="case-roulette__label muted small">Крутим призы…</p>
      <div ref={viewportRef} className="case-roulette__viewport">
        <div className="case-roulette__marker" aria-hidden />
        <div
          className={`case-roulette__track${ready ? " case-roulette__track--spin" : ""}`}
          style={{
            gap: SLOT_GAP,
            transform: `translate3d(-${offset}px, 0, 0)`,
            transitionDuration: ready ? `${SPIN_MS}ms` : "0ms",
          }}
        >
          {items.map((item, i) => (
            <CaseRouletteSlot
              key={`${item.title}-${i}`}
              item={item}
              highlight={settled && i === winIndex}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function CaseRouletteSlot({
  item,
  highlight,
}: {
  item: LootReward;
  highlight?: boolean;
}) {
  return (
    <div
      className={`case-roulette__slot${highlight ? " case-roulette__slot--win" : ""}`}
      style={{ width: SLOT_W, flex: `0 0 ${SLOT_W}px` }}
    >
      <span className="case-roulette__emoji" aria-hidden>
        {item.emoji}
      </span>
      <span className="case-roulette__title">{item.title}</span>
    </div>
  );
}
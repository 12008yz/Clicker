import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { LootReward } from "@tapforge/shared";
import { playSfx } from "../lib/sfx";
import { LootRewardGlyph } from "./LootRewardGlyph";
import "./CaseOpenRoulette.css";

const SLOT_W = 76;
const SLOT_GAP = 8;
const SPIN_MS = 3800;
const ENTER_MS = 420;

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
  const [entered, setEntered] = useState(false);
  const settledOnce = useRef(false);
  const openSoundPlayed = useRef(false);
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;

  useEffect(() => {
    if (openSoundPlayed.current) return;
    openSoundPlayed.current = true;
    playSfx("caseOpen");
    const raf = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useLayoutEffect(() => {
    if (!entered) return;
    const viewport = viewportRef.current;
    if (!viewport) return;

    let spinRaf = 0;
    let revealTimer = 0;
    let enterTimer = 0;
    let settleTimer = 0;
    let failTimer = 0;
    let ro: ResizeObserver | null = null;
    let spinStarted = false;

    const failOpen = () => {
      if (spinStarted || settledOnce.current) return;
      settledOnce.current = true;
      onSettledRef.current();
    };

    const startSpin = () => {
      if (spinStarted) return;
      const center = viewport.clientWidth / 2;
      if (center <= 0) return;

      spinStarted = true;
      if (failTimer) window.clearTimeout(failTimer);
      ro?.disconnect();
      ro = null;

      const stride = SLOT_W + SLOT_GAP;
      const winSlot = viewport.querySelector<HTMLElement>(
        `[data-slot-index="${winIndex}"]`,
      );
      let target = winIndex * stride;
      if (winSlot) {
        target = winSlot.offsetLeft + winSlot.offsetWidth / 2 - center;
      }

      setOffset(0);
      setReady(false);
      setSettled(false);
      settledOnce.current = false;

      enterTimer = window.setTimeout(() => {
        spinRaf = requestAnimationFrame(() => {
          setReady(true);
          setOffset(target);
        });
      }, ENTER_MS);

      settleTimer = window.setTimeout(() => {
        if (settledOnce.current) return;
        settledOnce.current = true;
        setSettled(true);
        revealTimer = window.setTimeout(() => onSettledRef.current(), 480);
      }, ENTER_MS + SPIN_MS + 120);
    };

    startSpin();
    if (!spinStarted) {
      ro = new ResizeObserver(() => startSpin());
      ro.observe(viewport);
      failTimer = window.setTimeout(failOpen, 2500);
      return () => {
        ro?.disconnect();
        if (failTimer) window.clearTimeout(failTimer);
        window.clearTimeout(enterTimer);
        window.clearTimeout(settleTimer);
        window.clearTimeout(revealTimer);
        cancelAnimationFrame(spinRaf);
      };
    }

    return () => {
      ro?.disconnect();
      if (failTimer) window.clearTimeout(failTimer);
      window.clearTimeout(enterTimer);
      window.clearTimeout(settleTimer);
      window.clearTimeout(revealTimer);
      cancelAnimationFrame(spinRaf);
    };
  }, [items, winIndex, entered]);

  const modal = (
    <div
      className={`case-roulette-overlay${
        entered ? " case-roulette-overlay--visible" : ""
      }`}
      role="dialog"
      aria-modal
      aria-busy={!settled}
      aria-label="Открытие кейса"
    >
      <div className="case-roulette-overlay__backdrop" aria-hidden />
      <div className="case-roulette-overlay__panel">
        <div className="case-roulette">
          <p className="case-roulette__label muted small">Крутим призы…</p>
          <div ref={viewportRef} className="case-roulette__viewport">
            <div className="case-roulette__marker" aria-hidden />
            <div
              className={`case-roulette__track${
                ready ? " case-roulette__track--spin" : ""
              }`}
              style={{
                gap: SLOT_GAP,
                paddingLeft: `calc(50% - ${SLOT_W / 2}px)`,
                paddingRight: `calc(50% - ${SLOT_W / 2}px)`,
                transform: `translate3d(-${offset}px, 0, 0)`,
                transitionDuration: ready ? `${SPIN_MS}ms` : "0ms",
              }}
            >
              {items.map((item, i) => (
                <CaseRouletteSlot
                  key={`${item.title}-${i}`}
                  index={i}
                  item={item}
                  highlight={settled && i === winIndex}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}

function CaseRouletteSlot({
  index,
  item,
  highlight,
}: {
  index: number;
  item: LootReward;
  highlight?: boolean;
}) {
  return (
    <div
      data-slot-index={index}
      className={`case-roulette__slot${highlight ? " case-roulette__slot--win" : ""}`}
      style={{ width: SLOT_W, flex: `0 0 ${SLOT_W}px` }}
    >
      <span className="case-roulette__emoji" aria-hidden>
        <LootRewardGlyph reward={item} size="md" />
      </span>
      <span className="case-roulette__title">{item.title}</span>
    </div>
  );
}
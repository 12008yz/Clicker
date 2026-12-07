import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import {
  HOME_TOUR_STEPS,
  markHomeTourCompleted,
  type HomeTourStep,
} from "../lib/homeTour";
import "./HomeOnboardingTour.css";

type Rect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

const DEFAULT_SPOT_OUTSET = 3;
const VIEWPORT_INSET = 8;
const CARD_GAP = 14;
const NAV_RESERVE_PX = 92;
const MIN_CARD_SPACE = 128;

function clampSpotToViewport(spot: Rect): Rect {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const min = VIEWPORT_INSET;
  const maxR = vw - min;
  const maxB = vh - min;

  let { top, left, width, height } = spot;
  let right = left + width;
  let bottom = top + height;

  if (top < min) {
    top = min;
  }
  if (left < min) {
    left = min;
  }
  if (right > maxR) {
    right = maxR;
  }
  if (bottom > maxB) {
    bottom = maxB;
  }

  width = Math.max(24, right - left);
  height = Math.max(24, bottom - top);

  return { top, left, width, height };
}

function computeSpotlightCardStyle(
  spot: Rect,
  preferAbove: boolean,
): CSSProperties {
  const vh = window.innerHeight;
  const belowTop = spot.top + spot.height + CARD_GAP;
  const roomBelow = vh - NAV_RESERVE_PX - belowTop;
  const roomAbove = spot.top - CARD_GAP;

  const base: CSSProperties = { left: 16, right: 16, maxWidth: 420, margin: "0 auto" };

  if (!preferAbove && roomBelow >= MIN_CARD_SPACE) {
    return { ...base, top: belowTop, bottom: "auto" };
  }
  if (preferAbove && roomAbove >= MIN_CARD_SPACE) {
    return { ...base, bottom: vh - spot.top + CARD_GAP, top: "auto" };
  }
  if (roomBelow >= roomAbove) {
    return { ...base, top: Math.min(belowTop, vh - NAV_RESERVE_PX - MIN_CARD_SPACE), bottom: "auto" };
  }
  return { ...base, bottom: vh - spot.top + CARD_GAP, top: "auto" };
}

type Props = {
  userId: string;
  onDone: () => void;
};

function stepLabel(current: number, total: number): string {
  return `${current} / ${total}`;
}

export function HomeOnboardingTour({ userId, onDone }: Props) {
  const [index, setIndex] = useState(0);
  const [spot, setSpot] = useState<Rect | null>(null);

  const step = HOME_TOUR_STEPS[index]!;
  const spotlightTotal = HOME_TOUR_STEPS.filter(
    (s) => s.kind === "spotlight",
  ).length;
  const spotlightIndex =
    step.kind === "spotlight"
      ? HOME_TOUR_STEPS.slice(0, index + 1).filter((s) => s.kind === "spotlight")
          .length
      : 0;

  const finish = useCallback(() => {
    markHomeTourCompleted(userId);
    onDone();
  }, [onDone, userId]);

  const setSpotFromEl = useCallback((el: HTMLElement, outset = DEFAULT_SPOT_OUTSET) => {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) {
      setSpot(null);
      return;
    }

    setSpot(
      clampSpotToViewport({
        top: r.top - outset,
        left: r.left - outset,
        width: r.width + outset * 2,
        height: r.height + outset * 2,
      }),
    );
  }, []);

  const measureTarget = useCallback(
    (
      targetId: string,
      opts?: {
        scrollNudge?: number;
        scrollBlock?: ScrollLogicalPosition;
        spotOutset?: number;
      },
    ) => {
      const el = document.querySelector<HTMLElement>(
        `[data-tour="${targetId}"]`,
      );
      if (!el) {
        setSpot(null);
        return;
      }

      const scrollNudge = opts?.scrollNudge ?? 0;
      const scrollBlock = opts?.scrollBlock ?? "nearest";
      const spotOutset = opts?.spotOutset ?? DEFAULT_SPOT_OUTSET;
      const navClear = window.innerHeight - NAV_RESERVE_PX;

      const applySpot = () => {
        const main = document.querySelector<HTMLElement>(".app-main");
        if (scrollNudge !== 0 && main) {
          const max = main.scrollHeight - main.clientHeight;
          main.scrollTop = Math.min(max, Math.max(0, main.scrollTop + scrollNudge));
        }
        setSpotFromEl(el, spotOutset);
      };

      const r = el.getBoundingClientRect();
      const inView =
        r.top >= VIEWPORT_INSET &&
        r.bottom <= navClear &&
        r.width > 0 &&
        r.height > 0;
      const needsScroll =
        scrollNudge !== 0 ||
        scrollBlock !== "nearest" ||
        !inView;

      if (!needsScroll) {
        setSpotFromEl(el, spotOutset);
        return;
      }

      el.scrollIntoView({ block: scrollBlock, behavior: "smooth" });
      window.setTimeout(() => {
        applySpot();
        if (scrollNudge !== 0) {
          window.setTimeout(() => setSpotFromEl(el, spotOutset), 100);
        }
      }, 320);
    },
    [setSpotFromEl],
  );

  useLayoutEffect(() => {
    if (step.kind !== "spotlight") {
      setSpot(null);
      return;
    }
    const spotOpts = {
      scrollNudge: step.mainScrollNudge,
      scrollBlock: step.scrollBlock,
      spotOutset: step.spotOutset,
    };
    const spotOutset = step.spotOutset ?? DEFAULT_SPOT_OUTSET;

    measureTarget(step.target, spotOpts);

    const remeasureSpot = () => {
      const el = document.querySelector<HTMLElement>(
        `[data-tour="${step.target}"]`,
      );
      if (el) setSpotFromEl(el, spotOutset);
    };

    window.addEventListener("resize", remeasureSpot);
    window.addEventListener("scroll", remeasureSpot, true);
    return () => {
      window.removeEventListener("resize", remeasureSpot);
      window.removeEventListener("scroll", remeasureSpot, true);
    };
  }, [index, measureTarget, setSpotFromEl, step]);

  useEffect(() => {
    document.body.classList.add("home-tour-active");
    return () => document.body.classList.remove("home-tour-active");
  }, []);

  const next = () => {
    if (index >= HOME_TOUR_STEPS.length - 1) {
      finish();
      return;
    }
    setIndex((i) => i + 1);
  };

  const overlay = (
    <div className="home-tour" role="presentation">
      {step.kind === "spotlight" && spot ? (
        <ScrimCutout spot={spot} showRing={step.showRing !== false} />
      ) : (
        <div className="home-tour__scrim home-tour__scrim--solid" aria-hidden />
      )}

      {step.kind === "spotlight" && !spot ? null : (
        <TourCard
          step={step}
          spot={step.kind === "spotlight" ? spot : null}
          progress={
            step.kind === "spotlight"
              ? stepLabel(spotlightIndex, spotlightTotal)
              : ""
          }
          onNext={next}
        />
      )}
    </div>
  );

  return createPortal(overlay, document.body);
}

function ScrimCutout({ spot, showRing }: { spot: Rect; showRing: boolean }) {
  const { top, left, width, height } = spot;
  const right = left + width;
  const bottom = top + height;
  const panel = (style: CSSProperties, key: string) => (
    <div
      key={key}
      className="home-tour__scrim-panel"
      style={style}
      aria-hidden
    />
  );

  return (
    <>
      {panel({ top: 0, left: 0, right: 0, height: top }, "t")}
      {panel({ top, left: 0, width: left, height }, "l")}
      {panel({ top, left: right, right: 0, height }, "r")}
      {panel({ top: bottom, left: 0, right: 0, bottom: 0 }, "b")}
      {showRing ? (
        <div
          className="home-tour__highlight-ring"
          style={{ top, left, width, height }}
          aria-hidden
        />
      ) : null}
    </>
  );
}

function TourCard({
  step,
  spot,
  progress,
  onNext,
}: {
  step: HomeTourStep;
  spot: Rect | null;
  progress: string;
  onNext: () => void;
}) {
  if (step.kind === "welcome") {
    return (
      <div
        className="home-tour__card home-tour__card--welcome game-panel"
        role="dialog"
        aria-modal
        aria-labelledby="home-tour-welcome-title"
      >
        <p className="home-tour__eyebrow">TapForge</p>
        <h2 id="home-tour-welcome-title" className="home-tour__title">
          Добро пожаловать в TapForge
        </h2>
        <p className="home-tour__lead muted">
          Короткий тур по главной — 30 секунд, и ты знаешь, где золото, игра и
          призы.
        </p>
        <ul className="home-tour__bullets">
          <li>Тапай и качай уровень</li>
          <li>Забирай ежедневный сундук в лавке</li>
          <li>Следи за топом недели — призы топ‑3</li>
        </ul>
        <div className="home-tour__actions">
          <button type="button" className="btn-primary" onClick={onNext}>
            Показать главную
          </button>
        </div>
      </div>
    );
  }

  if (step.kind === "finish") {
    return (
      <div
        className="home-tour__card home-tour__card--welcome game-panel"
        role="dialog"
        aria-modal
        aria-labelledby="home-tour-finish-title"
      >
        <h2 id="home-tour-finish-title" className="home-tour__title">
          Готово!
        </h2>
        <p className="home-tour__lead muted">
          Начни с ежедневного сундука в «Лавке» — он бесплатный раз в сутки. Удачи
          в игре!
        </p>
        <button type="button" className="btn-primary home-tour__actions-single" onClick={onNext}>
          Играть
        </button>
      </div>
    );
  }

  const preferAbove = step.placement === "top";
  const cardStyle =
    spot != null ? computeSpotlightCardStyle(spot, preferAbove) : undefined;

  return (
    <div
      className="home-tour__card home-tour__card--spotlight game-panel"
      style={cardStyle}
      role="dialog"
      aria-modal
      aria-labelledby="home-tour-step-title"
    >
      {progress ? (
        <p className="home-tour__progress muted">{progress}</p>
      ) : null}
      <h2 id="home-tour-step-title" className="home-tour__title">
        {step.title}
      </h2>
      <p className="home-tour__body muted">{step.body}</p>
      <div className="home-tour__actions">
        <button type="button" className="btn-primary" onClick={onNext}>
          Далее
        </button>
      </div>
    </div>
  );
}
import {
  useEffect,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  REWARD_SHOWCASE_SLIDES,
  coinsToNextLevel,
  estimateProfitPerHour,
  coinEarnStackMult,
  estimateProfitPerTap,
  rankForLevel,
  xpRequiredForNextLevel,
  energyBoostMods,
  secondsPerEnergyUnit,
  SIGNUP_MILESTONE_PROGRESS_LABEL,
  type MeResponse,
} from "@tapforge/shared";
import { ActiveBoostStrip } from "../components/ActiveBoostStrip";
import { ComboBadge } from "../components/ComboBadge";
import { RewardsCarousel } from "../components/RewardsCarousel";
import { formatTapProfit } from "../lib/format";
import type { TapFloat } from "../hooks/useTapBurst";
import { comboTapChipCssVars } from "../hooks/useComboDisplay";
import type { Tab } from "../components/BottomNav";
import { rankLabel } from "../lib/rankLabel";
import { fetchOnlinePlayers } from "../api";
import "./GameScreen.css";

const LOBBY_GAMES: readonly {
  id: string;
  icon: string;
  title: string;
  note: string;
  tab: Tab;
  ariaLabel: string;
  closed?: boolean;
}[] = [
  {
    id: "slots",
    icon: "🎰",
    title: "Слоты",
    note: "Скоро",
    tab: "slots",
    ariaLabel: "Слоты — скоро",
    closed: true,
  },
  {
    id: "roulette",
    icon: "🎡",
    title: "Рулетка",
    note: "В лавке",
    tab: "rewards",
    ariaLabel: "Рулетка — открыть лавку",
  },
  {
    id: "wheel",
    icon: "💎",
    title: "Колесо",
    note: "Скоро",
    tab: "rewards",
    ariaLabel: "Колесо — скоро",
    closed: true,
  },
  {
    id: "cards",
    icon: "🃏",
    title: "Карты",
    note: "Скоро",
    tab: "slots",
    ariaLabel: "Карты — скоро",
    closed: true,
  },
];

function LobbyClosedGears() {
  const cogPath =
    "M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.52-.4-1.08-.73-1.69-.98l-.38-2.65A.488.488 0 0 0 14 2h-4a.488.488 0 0 0-.49.42l-.38 2.65c-.61.25-1.17.59-1.69.98l-2.39-.96a.488.488 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.52.4 1.08.73 1.69.98l.38 2.65c.05.24.24.41.49.41h4c.25 0 .44-.17.49-.41l.38-2.65c.61-.25 1.17-.59 1.69-.98l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58ZM12 15.6A3.6 3.6 0 1 1 15.6 12 3.6 3.6 0 0 1 12 15.6Z";
  return (
    <span className="casino-lobby__gears" aria-hidden>
      <svg
        className="casino-lobby__gear casino-lobby__gear--a"
        viewBox="0 0 24 24"
        width="26"
        height="26"
      >
        <path fill="currentColor" d={cogPath} />
      </svg>
      <svg
        className="casino-lobby__gear casino-lobby__gear--b"
        viewBox="0 0 24 24"
        width="18"
        height="18"
      >
        <path fill="currentColor" d={cogPath} />
      </svg>
    </span>
  );
}

type Props = {
  me: MeResponse;
  active: boolean;
  onTap: () => void;
  onQuests: () => void;
  questsBadge?: boolean;
  canTap: boolean;
  canTapNow: () => boolean;
  tired: boolean;
  pendingTaps: number;
  tapFloats: TapFloat[];
  punch: boolean;
  comboDisplayMult: number;
  comboVisible: boolean;
  onNavigateTab: (tab: Tab) => void;
  onOpenBoosts: () => void;
};

export function GameScreen({
  me,
  active,
  onTap,
  onQuests,
  questsBadge,
  canTap,
  canTapNow,
  tired,
  pendingTaps,
  tapFloats,
  punch,
  comboDisplayMult,
  comboVisible,
  onNavigateTab,
  onOpenBoosts,
}: Props) {
  const [slide, setSlide] = useState(0);
  const [boostNudge, setBoostNudge] = useState(false);
  const [onlineNow, setOnlineNow] = useState<number | null>(null);
  const rank = rankForLevel(me.profile.level);
  const hasAutoclick = me.boosts.some((b) => b.sku === "autoclick_2h");
  const coinStack = coinEarnStackMult(me.doubleDayActive, me.boosts);
  const perTap = estimateProfitPerTap(me.profile.level) * coinStack;
  const perTapLabel = formatTapProfit(perTap);
  const perHour = estimateProfitPerHour(me.profile.level, hasAutoclick) * coinStack;
  const toNext = coinsToNextLevel(me.profile.level, BigInt(me.profile.xp));
  const xpNeed = xpRequiredForNextLevel(me.profile.level);
  const xpNow = BigInt(me.profile.xp);
  const levelPct =
    xpNeed > 0n
      ? Math.min(100, Number((xpNow * 10000n) / xpNeed) / 100)
      : 100;
  const displayEnergy = Math.max(0, me.profile.energy - pendingTaps);
  const energyMods = energyBoostMods(me.boosts);
  const energyPct =
    me.profile.energyMax > 0
      ? (displayEnergy / me.profile.energyMax) * 100
      : 0;
  const regenSecLabel = Math.ceil(secondsPerEnergyUnit(energyMods));

  const comboChipStyle = !tired ? comboTapChipCssVars(comboDisplayMult) : undefined;

  const tapHint = tired
    ? energyMods.regenMult > 1
      ? `Нет энергии — +1 через ~${regenSecLabel} с`
      : "Нет энергии — отдохни"
    : !canTap
      ? "Подождите…"
      : "Нажми — быстрый тап";

  useEffect(() => {
    if (!boostNudge) return;
    const id = window.setTimeout(() => setBoostNudge(false), 1100);
    return () => window.clearTimeout(id);
  }, [boostNudge]);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const refresh = () => {
      void fetchOnlinePlayers()
        .then((data) => {
          if (!cancelled) setOnlineNow(data.online);
        })
        .catch(() => {
          /* keep last value */
        });
    };
    refresh();
    const id = window.setInterval(refresh, 25_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [active]);

  const pulseBoostHint = () => {
    setBoostNudge(false);
    window.requestAnimationFrame(() => setBoostNudge(true));
  };

  const handleChipPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (!canTapNow()) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.pointerType === "touch" && !e.isPrimary) return;
    e.preventDefault();
    pulseBoostHint();
    onTap();
  };

  const handleChipKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!canTapNow()) return;
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    pulseBoostHint();
    onTap();
  };

  return (
    <div className="game-screen game-screen--casino">
      <header className="casino-home__head">
        <h1 className="casino-home__title">Главная</h1>
        <div className="casino-home__head-aside">
          <div className="casino-home__live-row">
            <p className="casino-home__online" aria-live="polite">
              Сейчас в приложении:{" "}
              <strong>
                {onlineNow != null ? onlineNow.toLocaleString("ru-RU") : "…"}
              </strong>
            </p>
            <div className="casino-home__badges-inline">
              {me.doubleDayActive && (
                <span className="casino-pill casino-pill--gold">×2 день</span>
              )}
              {me.profile.streakDays > 0 && (
                <span className="casino-pill">{me.profile.streakDays} дн.</span>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="casino-home__banner">
        <RewardsCarousel
          slides={REWARD_SHOWCASE_SLIDES}
          active={active}
          index={slide}
          onIndex={setSlide}
        />
      </div>

      <section className="casino-lobby" aria-label="Игры" data-tour="lobby">
        <div className="casino-lobby__head">
          <p className="casino-lobby__title">Зал игр</p>
          <p className="casino-lobby__hint muted small">рулетка · скоро ещё</p>
        </div>
        <div className="casino-lobby__grid">
          {LOBBY_GAMES.map((g) =>
            g.closed ? (
              <div
                key={g.id}
                className="casino-lobby__tile casino-lobby__tile--closed"
                role="status"
                aria-label={g.ariaLabel}
              >
                <div className="casino-lobby__tile-copy">
                  <span className="casino-lobby__tile-title">{g.title}</span>
                  <span className="casino-lobby__tile-note">{g.note}</span>
                </div>
                <LobbyClosedGears />
              </div>
            ) : (
              <button
                key={g.id}
                type="button"
                className="casino-lobby__tile"
                aria-label={g.ariaLabel}
                onClick={() => onNavigateTab(g.tab)}
              >
                <span className="casino-lobby__tile-icon" aria-hidden>
                  {g.icon}
                </span>
                <span className="casino-lobby__tile-title">{g.title}</span>
                <span className="casino-lobby__tile-note">{g.note}</span>
              </button>
            ),
          )}
        </div>
      </section>

      <div id="active-boosts">
        <ActiveBoostStrip me={me} />
      </div>

      <div className="casino-wallet game-panel casino-wallet--near-play">
        <div className="casino-wallet__meta">
          <span className="casino-wallet__rank">{rankLabel(rank.tier)}</span>
          <span className="casino-wallet__sep">·</span>
          <span>Ур. {me.profile.level}</span>
          <span className="casino-wallet__sep">·</span>
          <span>+{perTapLabel} за тап</span>
        </div>
        <div className="casino-wallet__xp-row">
          <span className="casino-wallet__xp-label">VIP</span>
          <div
            className="casino-wallet__xp game-bar"
            role="progressbar"
            aria-valuenow={Math.round(levelPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Прогресс уровня"
          >
            <div
              className="game-bar__fill game-bar__fill--gold"
              style={{ width: `${levelPct}%` }}
            />
          </div>
          <span className="casino-wallet__xp-pct">{Math.floor(levelPct)}%</span>
        </div>
        {me.signupMilestone && !me.signupMilestone.completed ? (
          <div className="casino-wallet__xp-row casino-wallet__xp-row--bonus">
            <span className="casino-wallet__xp-label">
              {SIGNUP_MILESTONE_PROGRESS_LABEL}
            </span>
            <div
              className="casino-wallet__xp game-bar"
              role="progressbar"
              aria-valuenow={me.signupMilestone.clicks}
              aria-valuemin={0}
              aria-valuemax={me.signupMilestone.target}
              aria-label="Клики до кейса"
            >
              <div
                className="game-bar__fill game-bar__fill--gems"
                style={{
                  width: `${Math.min(
                    100,
                    (me.signupMilestone.clicks / me.signupMilestone.target) *
                      100,
                  )}%`,
                }}
              />
            </div>
            <span className="casino-wallet__xp-pct">
              {me.signupMilestone.clicks}/{me.signupMilestone.target}
            </span>
          </div>
        ) : null}
        <ul className="casino-wallet__stats" aria-label="Статистика">
          <li>
            <span className="casino-wallet__stat-k">за тап</span>
            <span className="casino-wallet__stat-v">+{perTapLabel}</span>
          </li>
          <li>
            <span className="casino-wallet__stat-k">до уровня</span>
            <span className="casino-wallet__stat-v">
              {formatCompact(Number(toNext))}
            </span>
          </li>
          <li>
            <span className="casino-wallet__stat-k">пассив / ч</span>
            <span className="casino-wallet__stat-v">
              +{formatCompact(perHour)}
            </span>
          </li>
        </ul>
      </div>

      <section
        className={[
          "casino-play game-panel",
          comboChipStyle ? "casino-play--combo" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        style={comboChipStyle}
        aria-label="Быстрая игра"
      >
        <div className="casino-play__head">
          <p className="casino-play__label">Быстрый тап</p>
          <span className="casino-play__hint muted small">{tapHint}</span>
        </div>
        <div className="casino-play__tap-zone">
          <div className="casino-play__ambience" aria-hidden>
            <div className="casino-play__glow" />
            <div className="casino-play__pulse" />
          </div>
          <div className="casino-play__stage">
          {tapFloats.map((f, i) => (
            <p
              key={f.id}
              className="float-earn float-earn--tap"
              style={{
                marginLeft: `${(i % 3) * 12 - 12}px`,
                animationDelay: `${i * 0.04}s`,
              }}
            >
              +{f.amount}
            </p>
          ))}
          <ComboBadge displayMult={comboDisplayMult} visible={comboVisible} />
          <button
            type="button"
            className={[
              "casino-chip-btn",
              punch ? "casino-chip-btn--punch" : "",
              tired ? "casino-chip-btn--tired" : "",
              !canTap ? "casino-chip-btn--wait" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            disabled={!canTap}
            onPointerDown={handleChipPointerDown}
            onKeyDown={handleChipKeyDown}
            aria-label={tapHint}
            data-tour="tap"
          >
            <span className="casino-chip-btn__face">
              <span className="casino-chip-btn__logo" aria-hidden>
                ♠
              </span>
              <span className="casino-chip-btn__text">Играть</span>
            </span>
          </button>
          </div>
        </div>
        <div className="casino-play__actions">
          <button
            type="button"
            className="casino-play__action"
            onClick={onQuests}
            aria-label="Задания"
            data-tour="quests"
          >
            <span className="casino-play__action-icon" aria-hidden>
              ◎
            </span>
            <span className="casino-play__action-label">Задания</span>
            {questsBadge ? <span className="casino-play__action-badge" aria-hidden /> : null}
          </button>
          <button
            type="button"
            className={[
              "casino-play__action",
              "casino-play__action--boost",
              boostNudge ? "casino-play__action--nudge" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={onOpenBoosts}
            aria-label="Усиления — купить"
          >
            <span className="casino-play__action-icon" aria-hidden>
              ★
            </span>
            <span className="casino-play__action-label">Усиления</span>
          </button>
        </div>
      </section>

      <div className="energy-row game-resource energy-row--casino">
        <span className="energy-row__bolt" aria-hidden>
          ⚡
        </span>
        <div className="energy-row__body">
          <span className="energy-row__label">Энергия</span>
          <div
            className="energy-row__bar game-bar"
            role="progressbar"
            aria-valuenow={Math.round(energyPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Энергия"
          >
            <div
              className="game-bar__fill game-bar__fill--energy"
              style={{ width: `${energyPct}%` }}
            />
          </div>
        </div>
        <span className="energy-row__text">
          {displayEnergy}/{me.profile.energyMax}
        </span>
      </div>
    </div>
  );
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.floor(n));
}
import type { MeResponse } from "@tapforge/shared";
import {
  coinsToNextLevel,
  estimateProfitPerHour,
  estimateProfitPerTap,
  rankForLevel,
  xpRequiredForNextLevel,
} from "@tapforge/shared";
import { ActiveBoostStrip } from "../components/ActiveBoostStrip";
import { ComboBadge } from "../components/ComboBadge";
import { CharacterForge } from "../components/CharacterForge";
import { formatCoins } from "../lib/format";
import type { TapFloat } from "../hooks/useTapBurst";
import "./GameScreen.css";

type Props = {
  me: MeResponse;
  onTap: () => void;
  onBoost: () => void;
  onQuests: () => void;
  questsBadge?: boolean;
  canTap: boolean;
  tired: boolean;
  pendingTaps: number;
  tapFloats: TapFloat[];
  displayCoins: string;
  punch: boolean;
  comboDisplayMult: number;
  comboVisible: boolean;
};

export function GameScreen({
  me,
  onTap,
  onBoost,
  onQuests,
  questsBadge,
  canTap,
  tired,
  pendingTaps,
  tapFloats,
  displayCoins,
  punch,
  comboDisplayMult,
  comboVisible,
}: Props) {
  const rank = rankForLevel(me.profile.level);
  const hasAutoclick = me.boosts.some((b) => b.sku === "autoclick_2h");
  const perTap = estimateProfitPerTap(me.profile.level);
  const perHour = estimateProfitPerHour(me.profile.level, hasAutoclick);
  const toNext = coinsToNextLevel(me.profile.level, BigInt(me.profile.xp));
  const xpNeed = xpRequiredForNextLevel(me.profile.level);
  const xpNow = BigInt(me.profile.xp);
  const levelPct =
    xpNeed > 0n
      ? Math.min(100, Number((xpNow * 10000n) / xpNeed) / 100)
      : 100;
  const displayEnergy = Math.max(0, me.profile.energy - pendingTaps);
  const energyPct =
    me.profile.energyMax > 0
      ? (displayEnergy / me.profile.energyMax) * 100
      : 0;

  const hasBadges = me.doubleDayActive || me.profile.streakDays > 0;

  return (
    <div className="game-screen game-screen--full">
      <header className="game-hud">
        <div className="game-hud__panel game-panel">
          <div className="game-hud__top">
            <div className="game-hud__chip game-hud__chip--coins">
              <span className="coin-ico" aria-hidden />
              <span className="game-hud__coins">
                {Number(displayCoins).toLocaleString("ru-RU")}
              </span>
            </div>
            <div className="game-hud__chip game-hud__chip--diamonds">
              <span className="diamond-ico diamond-ico--hud" aria-hidden />
              <span className="game-hud__diamonds">
                {Number(me.profile.diamonds ?? "0").toLocaleString("ru-RU")}
              </span>
            </div>
            <div className="game-hud__chip game-hud__chip--level">
              <span className="game-hud__rank">{rankLabel(rank.tier)}</span>
              <span className="game-hud__level">Ур. {me.profile.level}</span>
            </div>
          </div>
          <div className="game-hud__xp-row">
            <span className="game-hud__xp-label">Опыт</span>
            <div
              className="game-hud__xp game-bar"
              role="progressbar"
              aria-valuenow={Math.round(levelPct)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Прогресс уровня"
            >
              <div
                className="game-bar__fill"
                style={{ width: `${levelPct}%` }}
              />
            </div>
            <span className="game-hud__xp-pct">{Math.floor(levelPct)}%</span>
          </div>
          <ul className="game-hud__stats" aria-label="Статистика">
            <li>
              <span className="game-hud__stat-k">удар</span>
              <span className="game-hud__stat-v">+{perTap}</span>
            </li>
            <li>
              <span className="game-hud__stat-k">до апа</span>
              <span className="game-hud__stat-v">
                {formatCompact(Number(toNext))}
              </span>
            </li>
            <li>
              <span className="game-hud__stat-k">/ час</span>
              <span className="game-hud__stat-v">
                +{formatCompact(perHour)}
              </span>
            </li>
          </ul>
          {hasBadges && (
            <div className="game-hud__badges">
              {me.doubleDayActive && (
                <span className="game-hud__pill game-hud__pill--x2">×2 день</span>
              )}
              {me.profile.streakDays > 0 && (
                <span className="game-hud__pill">
                  🔥 {me.profile.streakDays} дн.
                </span>
              )}
            </div>
          )}
        </div>
      </header>

      <ActiveBoostStrip me={me} />

      <div className="play-stage">
        <div className="play-stage__vignette" aria-hidden />
        <div className="play-stage__platform" aria-hidden />
        <CharacterForge
          me={me}
          onTap={onTap}
          disabled={!canTap}
          tired={tired}
          punch={punch}
        />
        {tapFloats.map((f, i) => (
          <p
            key={f.id}
            className="float-earn"
            style={{
              marginLeft: `${(i % 3) * 12 - 12}px`,
              animationDelay: `${i * 0.04}s`,
            }}
          >
            +{formatCoins(f.amount)}
          </p>
        ))}
        <ComboBadge displayMult={comboDisplayMult} visible={comboVisible} />
        <button
          type="button"
          className="quests-fab"
          onClick={onQuests}
          aria-label="Задания"
        >
          <span className="quests-fab__icon" aria-hidden>
            ✓
          </span>
          {questsBadge ? <span className="quests-fab__badge" aria-hidden /> : null}
        </button>
        <button type="button" className="boost-fab" onClick={onBoost}>
          🚀 Усиление
        </button>
      </div>

      <div className="energy-row game-resource">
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

function rankLabel(tier: string): string {
  const map: Record<string, string> = {
    Bronze: "Бронза",
    Silver: "Серебро",
    Steel: "Сталь",
    Gold: "Золото",
    Platinum: "Платина",
    Mythril: "Мифрил",
    Epic: "Эпик",
    Legend: "Легенда",
    "Forge Master": "Мастер кузни",
  };
  return map[tier] ?? tier;
}
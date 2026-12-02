import type { MeResponse } from "@tapforge/shared";
import {
  coinsToNextLevel,
  estimateProfitPerHour,
  estimateProfitPerTap,
  rankForLevel,
  xpRequiredForNextLevel,
} from "@tapforge/shared";
import { ComboBadge } from "../components/ComboBadge";
import { CharacterForge } from "../components/CharacterForge";
import { formatCoins } from "../lib/format";
import type { TapFloat } from "../hooks/useTapBurst";
import "./GameScreen.css";

type Props = {
  me: MeResponse;
  onTap: () => void;
  onBoost: () => void;
  canTap: boolean;
  tired: boolean;
  pendingTaps: number;
  tapFloats: TapFloat[];
  displayCoins: string;
  punch: boolean;
  tapSeq: number;
  comboDisplayMult: number;
  comboVisible: boolean;
};

export function GameScreen({
  me,
  onTap,
  onBoost,
  canTap,
  tired,
  pendingTaps,
  tapFloats,
  displayCoins,
  punch,
  tapSeq,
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

  const hasBadges =
    me.doubleDayActive ||
    me.profile.streakDays > 0 ||
    me.profile.streakFireTier > 0;

  return (
    <div className="game-screen game-screen--full">
      <header className="game-hud glass-card">
        <div className="game-hud__top">
          <div className="game-hud__balance">
            <span className="coin-ico" aria-hidden />
            <span className="game-hud__coins">
              {Number(displayCoins).toLocaleString("ru-RU")}
            </span>
          </div>
          <div className="game-hud__meta">
            <span className="game-hud__rank">{rankLabel(rank.tier)}</span>
            <span className="game-hud__level">Ур. {me.profile.level}</span>
          </div>
        </div>
        <div className="game-hud__xp">
          <div
            className="game-hud__xp-fill"
            style={{ width: `${levelPct}%` }}
          />
        </div>
        <ul className="game-hud__stats" aria-label="Статистика">
          <li>
            <span className="game-hud__stat-k">удар</span>
            <span className="game-hud__stat-v">+{perTap}</span>
          </li>
          <li>
            <span className="game-hud__stat-k">до апа</span>
            <span className="game-hud__stat-v">{formatCompact(Number(toNext))}</span>
          </li>
          <li>
            <span className="game-hud__stat-k">/ час</span>
            <span className="game-hud__stat-v">+{formatCompact(perHour)}</span>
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
      </header>

      <div className="play-stage">
        <CharacterForge
          me={me}
          onTap={onTap}
          disabled={!canTap}
          tired={tired}
          punch={punch}
          tapSeq={tapSeq}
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
        <button type="button" className="boost-fab" onClick={onBoost}>
          🚀 Усиление
        </button>
      </div>

      <div className="energy-row">
        <span className="energy-row__bolt" aria-hidden>
          ⚡
        </span>
        <div className="energy-row__bar">
          <div
            className="energy-row__fill"
            style={{ width: `${energyPct}%` }}
          />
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
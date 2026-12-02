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

  return (
    <div className="game-screen game-screen--full">
      {me.doubleDayActive && (
        <p className="double-day-banner">День ×2 — все очки вдвое</p>
      )}
      {me.profile.streakDays > 0 && (
        <p className="streak-line muted small">
          Серия: {me.profile.streakDays} дн.
          {me.profile.streakFireTier > 0 ? " · огонь на кузне" : ""}
        </p>
      )}
      <StatsStrip perTap={perTap} toNext={toNext} perHour={perHour} />

      <div className="balance-row">
        <span className="coin-ico" aria-hidden />
        <span className="balance-row__value">
          {Number(displayCoins).toLocaleString("ru-RU")}
        </span>
      </div>

      <div className="rank-bar">
        <div className="rank-bar__head">
          <span>
            {rank.tier} ›
          </span>
          <span>
            Уровень {me.profile.level}
          </span>
        </div>
        <div className="rank-bar__track">
          <div
            className="rank-bar__fill"
            style={{ width: `${levelPct}%` }}
          />
        </div>
      </div>

      <div className="play-stage">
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

function StatsStrip({
  perTap,
  toNext,
  perHour,
}: {
  perTap: number;
  toNext: bigint;
  perHour: number;
}) {
  return (
    <div className="stats-strip">
      <StatChip label="За удар" value={`+${perTap}`} />
      <StatChip label="До апа" value={formatCompact(Number(toNext))} />
      <StatChip label="В час" value={`+${formatCompact(perHour)}`} />
    </div>
  );
}

function StatChip(props: { label: string; value: string }) {
  return (
    <div className="stats-chip">
      <span className="stats-chip__title">{props.label}</span>
      <span className="stats-chip__value">{props.value}</span>
    </div>
  );
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.floor(n));
}
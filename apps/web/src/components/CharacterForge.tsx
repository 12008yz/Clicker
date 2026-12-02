import type { KeyboardEvent, PointerEvent } from "react";
import { characterStage, type MeResponse } from "@tapforge/shared";
import "./CharacterForge.css";

type Props = {
  me: MeResponse;
  onTap: () => void;
  disabled?: boolean;
  tired?: boolean;
  punch: boolean;
};

export function CharacterForge({ me, onTap, disabled, tired, punch }: Props) {
  const handleTap = () => {
    if (disabled) return;
    onTap();
  };

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    handleTap();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    handleTap();
  };
  const stage = characterStage(me.profile.level);
  const fire = me.profile.streakFireTier ?? 0;
  const frame = me.equippedCosmetics.find((c) => c.kind === "frame");
  const title = me.equippedCosmetics.find((c) => c.kind === "title");

  return (
    <button
      type="button"
      className={[
        "forge-arena",
        punch ? "forge-arena--punch" : "",
        tired ? "forge-arena--tired" : "",
        fire > 0 ? `forge-arena--fire-${fire}` : "",
        frame ? `forge-arena--frame-${frame.id}` : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
      disabled={disabled}
      aria-label="Кузнец-чип — удар по наковальне"
    >
      <div className="forge-arena__glow" />
      <svg
        className={`chip-smith chip-smith--s${stage}`}
        viewBox="0 0 200 200"
        role="img"
        aria-labelledby="chip-title"
      >
        <title id="chip-title">Кузнец-чип</title>
        <defs>
          <radialGradient id="forgeGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ff9f43" stopOpacity="0.55" />
            <stop offset="55%" stopColor="#ff6b35" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#7b61ff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="flameGrad" x1="99" y1="92" x2="99" y2="118" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fff4b0" />
            <stop offset="35%" stopColor="#ffb347" />
            <stop offset="75%" stopColor="#ff6b35" />
            <stop offset="100%" stopColor="#e83a1a" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        {/* Левая рука — одна плавная линия от плеча */}
        <path
          className="chip-limb"
          d="M72 86 C52 90 50 104 56 122"
          fill="none"
          strokeLinecap="round"
        />

        {/* Правая рука + молот справа от головы */}
        <g className="chip-hammer-pivot">
          <path
            className="chip-limb"
            d="M128 86 C146 82 154 70 156 56"
            fill="none"
            strokeLinecap="round"
          />
          <g transform="translate(156 48) rotate(-12)">
            <rect x="-3.5" y="-2" width="7" height="16" rx="2" fill="#5c4030" />
            <rect
              x="-15"
              y="-12"
              width="30"
              height="12"
              rx="3"
              className="chip-hammer-head"
            />
            <rect
              x="-11"
              y="-10"
              width="10"
              height="3"
              rx="1"
              fill="rgba(255,255,255,0.18)"
            />
          </g>
        </g>

        <rect x="72" y="72" width="56" height="40" rx="11" className="chip-body" />
        <rect x="80" y="80" width="40" height="16" rx="4" className="chip-core" />
        <circle cx="90" cy="88" r="2.6" className="chip-led" />
        <circle cx="100" cy="88" r="2.6" className="chip-led chip-led--delay" />
        <circle cx="110" cy="88" r="2.6" className="chip-led chip-led--delay2" />
        {stage >= 2 && (
          <path d="M76 100 h48 v12 c0 3-48 5-48 1 v-13z" className="chip-apron" />
        )}

        <rect x="80" y="110" width="12" height="18" rx="4" className="chip-metal-dark" />
        <rect x="108" y="110" width="12" height="18" rx="4" className="chip-metal-dark" />
        <rect x="78" y="125" width="16" height="6" rx="2" className="chip-boot" />
        <rect x="106" y="125" width="16" height="6" rx="2" className="chip-boot" />

        {/* Наковальня — сразу под ногами, компактный силуэт */}
        <g className="chip-anvil">
          <path
            className="chip-anvil-body"
            d="M46 132
               C34 136 30 148 44 150
               L70 142
               L74 154
               L58 168
               L142 168
               L126 154
               L130 142
               L156 132
               L156 124
               L52 124
               C50 124 48 128 46 132 Z"
          />
          <rect x="56" y="123" width="92" height="9" rx="2" className="chip-anvil-face" />
          <rect
            x="64"
            y="123"
            width="40"
            height="3"
            rx="1"
            fill="rgba(255,255,255,0.16)"
          />
          <rect x="90" y="118" width="18" height="7" rx="2" className="chip-ingot" />
          <g className="chip-forge-fire" aria-hidden>
            <ellipse className="chip-forge-glow" cx="99" cy="120" rx="26" ry="12" />
            <path
              className="chip-flame chip-flame--1"
              d="M99 108 Q88 98 92 114 Q94 106 99 108 Q104 106 106 114 Q110 98 99 108Z"
            />
            <path
              className="chip-flame chip-flame--2"
              d="M99 104 Q93 94 96 108 Q97 102 99 104 Q101 102 102 108 Q105 94 99 104Z"
            />
            <circle className="chip-ember chip-ember--1" cx="92" cy="112" r="1.6" />
            <circle className="chip-ember chip-ember--2" cx="108" cy="109" r="1.3" />
            <circle className="chip-ember chip-ember--3" cx="102" cy="116" r="1.1" />
          </g>
        </g>

        <g className="chip-head">
          <rect x="66" y="34" width="68" height="40" rx="11" className="chip-head-shell" />
          {pinOffsets.map((y) => (
            <g key={y}>
              <rect x="58" y={y} width="8" height="3.2" rx="1" className="chip-pin" />
              <rect x="134" y={y} width="8" height="3.2" rx="1" className="chip-pin" />
            </g>
          ))}
          <rect x="78" y="44" width="44" height="22" rx="5" fill="#0d0d14" />
          <ellipse cx="90" cy="54" rx="6.2" ry="7" className="chip-eye" />
          <ellipse cx="110" cy="54" rx="6.2" ry="7" className="chip-eye" />
          <rect x="88" y="61" width="24" height="2.2" rx="1" fill="#2a2a36" />
          {stage >= 3 && (
            <>
              <path d="M64 38 h72 v8 q-36 10-72 0 z" className="chip-visor" />
              <rect x="92" y="28" width="16" height="7" rx="2" className="chip-crown" />
            </>
          )}
        </g>

        <g className="chip-sparks" aria-hidden>
          <circle cx="108" cy="106" r="3.5" fill="#ffcc66" />
          <circle cx="94" cy="102" r="2.5" fill="#ff9f43" />
          <circle cx="120" cy="100" r="2" fill="#ffe08a" />
          <circle cx="104" cy="98" r="1.5" fill="#ff6b35" />
          <path
            d="M99 94 l3-5 2 4 5 1-3 3 1 5-5-3-5 3 1-5-3-3 5-1z"
            fill="#e8d4ff"
          />
        </g>
      </svg>
      {title ? (
        <span className="forge-arena__title">{title.title}</span>
      ) : null}
    </button>
  );
}

const pinOffsets = [40, 47, 54, 61];

import type { KeyboardEvent, PointerEvent } from "react";
import type { MeResponse } from "@tapforge/shared";
import "./CharacterForge.css";

const FORGE_HERO_SRC = `${import.meta.env.BASE_URL}forge-hero.jpg`;

function HeroMotion({ punch, src }: { punch: boolean; src: string }) {
  return (
    <div
      className={[
        "forge-arena__hero-motion",
        punch ? "forge-arena__hero-motion--strike" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <img className="forge-arena__hero" src={src} alt="" draggable={false} />
    </div>
  );
}

type Props = {
  me: MeResponse;
  onTap: () => void;
  disabled?: boolean;
  tired?: boolean;
  punch: boolean;
  tapSeq: number;
};

export function CharacterForge({ me, onTap, disabled, tired, punch, tapSeq }: Props) {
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
  const fire = me.profile.streakFireTier ?? 0;
  const frame = me.equippedCosmetics.find((c) => c.kind === "frame");
  const title = me.equippedCosmetics.find((c) => c.kind === "title");

  return (
    <button
      type="button"
      className={[
        "forge-arena",
        "forge-arena--hero",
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
      <div className="forge-arena__ring" aria-hidden />
      <div key={tapSeq} className="forge-arena__impact" aria-hidden />
      <HeroMotion key={tapSeq} punch={punch} src={FORGE_HERO_SRC} />
      {title ? (
        <span className="forge-arena__title">{title.title}</span>
      ) : null}
    </button>
  );
}
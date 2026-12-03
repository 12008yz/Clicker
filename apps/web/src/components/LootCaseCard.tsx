import { useState } from "react";
import type { LootReward } from "@tapforge/shared";
import "./LootCaseCard.css";

export type LootCaseVariant = "welcome" | "standard";

const CASE_ART: Record<LootCaseVariant, string> = {
  welcome: `${import.meta.env.BASE_URL}promo/case-welcome.png`,
  standard: `${import.meta.env.BASE_URL}promo/case-premium.png`,
};

export type LootCaseDisabledReason =
  | "welcome_cooldown"
  | "insufficient_diamonds";

type Props = {
  variant: LootCaseVariant;
  title: string;
  badge: string;
  priceLabel: string;
  drops: LootReward[];
  disabled?: boolean;
  disabledReason?: LootCaseDisabledReason;
  busy?: boolean;
  opened?: boolean;
  onOpen: () => void;
};

export function LootCaseCard({
  variant,
  title,
  badge,
  priceLabel,
  drops,
  disabled,
  disabledReason,
  busy,
  opened,
  onOpen,
}: Props) {
  const [selectedDrop, setSelectedDrop] = useState<number | null>(null);
  const btnLabel = busy
    ? "Открываем…"
    : disabled && disabledReason === "insufficient_diamonds"
      ? "Не хватает"
      : disabled && disabledReason === "welcome_cooldown"
        ? "Завтра"
        : "Открыть";
  return (
    <article
      className={`loot-case-card loot-case-card--${variant}${opened ? " loot-case-card--opened" : ""}${busy ? " loot-case-card--busy" : ""}`}
    >
      <div className="loot-case-card__glow" aria-hidden />
      <header className="loot-case-card__head">
        <span className="loot-case-card__badge">{badge}</span>
        <h4 className="loot-case-card__title">{title}</h4>
        <span className="loot-case-card__price">{priceLabel}</span>
      </header>

      <div
        className={`loot-case-card__art${opened ? " loot-case-card__art--open" : ""}`}
      >
        <img
          className="loot-case-card__art-img"
          src={CASE_ART[variant]}
          alt=""
          width={200}
          height={200}
          loading="lazy"
          decoding="async"
        />
      </div>

      <div className="loot-case-card__drops">
        <p className="loot-case-card__drops-label muted small">Может выпасть</p>
        <ul className="loot-case-card__drops-list">
          {drops.map((d, i) => {
            const active = selectedDrop === i;
            return (
              <li key={`${d.title}-${i}`}>
                <button
                  type="button"
                  className={`loot-case-card__drop-btn${active ? " loot-case-card__drop-btn--active" : ""}`}
                  aria-label={d.title}
                  aria-pressed={active}
                  onClick={() =>
                    setSelectedDrop((cur) => (cur === i ? null : i))
                  }
                >
                  <span aria-hidden>{d.emoji}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {selectedDrop != null && drops[selectedDrop] && (
          <p className="loot-case-card__drop-hint" role="status">
            <span className="loot-case-card__drop-hint-emoji" aria-hidden>
              {drops[selectedDrop].emoji}
            </span>
            {drops[selectedDrop].title}
          </p>
        )}
      </div>

      <button
        type="button"
        className="btn-primary loot-case-card__btn"
        disabled={disabled || busy}
        onClick={onOpen}
      >
        {btnLabel}
      </button>
    </article>
  );
}

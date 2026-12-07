import type { SlotCatalogEntry } from "../slots/catalog";
import "./SlotLobbyCard.css";

type Props = {
  game: SlotCatalogEntry;
  onOpen: (id: string) => void;
};

function badgeLabel(badge: SlotCatalogEntry["badge"]): string | null {
  if (badge === "new") return "NEW";
  if (badge === "hot") return "HOT";
  return null;
}

export function SlotLobbyCard({ game, onOpen }: Props) {
  const badge = badgeLabel(game.badge);
  const locked = !game.playable;

  return (
    <button
      type="button"
      className={`slot-lobby-card${locked ? " slot-lobby-card--locked" : ""}`}
      disabled={locked}
      onClick={() => onOpen(game.id)}
      aria-label={
        locked
          ? `${game.title} — скоро`
          : `Играть в ${game.title}`
      }
    >
      <div
        className={`slot-lobby-card__art slot-lobby-card__art--${game.cover}`}
        style={
          game.coverImage
            ? { backgroundImage: `url(${game.coverImage})` }
            : undefined
        }
      >
        {badge ? (
          <span
            className={`slot-lobby-card__badge slot-lobby-card__badge--${game.badge}`}
          >
            {badge}
          </span>
        ) : null}
        <span className="slot-lobby-card__provider">{game.provider}</span>
        {locked ? <span className="slot-lobby-card__lock" aria-hidden /> : null}
      </div>
      <div className="slot-lobby-card__titlebar">
        <span className="slot-lobby-card__title">{game.title}</span>
      </div>
    </button>
  );
}
import type { LeaderboardWeekEntry } from "@tapforge/shared";
import {
  cosmeticLabelShort,
  equippedCosmeticByKind,
} from "../lib/equippedCosmetics";
import { UserPhotoAvatar } from "./UserPhotoAvatar";
import "./WeeklyPodium.css";

type Props = {
  entries: LeaderboardWeekEntry[];
  onPlayerClick?: (userId: string) => void;
};

type Slot = {
  place: 1 | 2 | 3;
  variant: "gold" | "silver" | "bronze";
  cup: string;
  entry: LeaderboardWeekEntry | null;
};

function PodiumSlot({
  slot,
  onPlayerClick,
}: {
  slot: Slot;
  onPlayerClick?: (userId: string) => void;
}) {
  const e = slot.entry;
  const frame = e ? equippedCosmeticByKind(e.equippedCosmetics, "frame") : null;
  const title = e ? equippedCosmeticByKind(e.equippedCosmetics, "title") : null;
  const body = (
    <>
      <span className="weekly-podium__cup" aria-hidden>
        {slot.cup}
      </span>
      {e ? (
        <span className="weekly-podium__avatar-slot">
          <UserPhotoAvatar
            className="weekly-podium__avatar"
            name={e.displayName}
            photoUrl={e.photoUrl}
            frameId={frame?.id}
          />
        </span>
      ) : (
        <div className="weekly-podium__avatar" aria-hidden>
          —
        </div>
      )}
      <span className="weekly-podium__name">
        {e ? e.displayName : "Свободно"}
      </span>
      {title ? (
        <span className="weekly-podium__title">
          {cosmeticLabelShort(title.title)}
        </span>
      ) : null}
      <span className="weekly-podium__score">
        {e ? e.score.toLocaleString("ru-RU") : "0"}
      </span>
      <div className="weekly-podium__plinth" aria-label={`${slot.place} место`}>
        <span>{slot.place}</span>
      </div>
    </>
  );

  if (e && onPlayerClick) {
    return (
      <button
        type="button"
        className={`weekly-podium__col weekly-podium__col--${slot.variant} weekly-podium__col--btn`}
        onClick={() => onPlayerClick(e.userId)}
        aria-label={`Профиль: ${e.displayName}`}
      >
        {body}
      </button>
    );
  }

  return (
    <div className={`weekly-podium__col weekly-podium__col--${slot.variant}`}>
      {body}
    </div>
  );
}

export function WeeklyPodium({ entries, onPlayerClick }: Props) {
  const byRank = (r: number) => entries.find((e) => e.rank === r) ?? null;

  const slots: Slot[] = [
    { place: 2, variant: "silver", cup: "🥈", entry: byRank(2) },
    { place: 1, variant: "gold", cup: "🏆", entry: byRank(1) },
    { place: 3, variant: "bronze", cup: "🥉", entry: byRank(3) },
  ];

  return (
    <section className="weekly-podium" aria-label="Топ‑3 недели">
      {slots.map((slot) => (
        <PodiumSlot key={slot.place} slot={slot} onPlayerClick={onPlayerClick} />
      ))}
    </section>
  );
}

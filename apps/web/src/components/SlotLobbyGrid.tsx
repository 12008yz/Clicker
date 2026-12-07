import { SLOT_CATALOG } from "../slots/catalog";
import { SlotLobbyCard } from "./SlotLobbyCard";
import "./SlotLobbyGrid.css";

type Props = {
  onOpenGame: (id: string) => void;
};

export function SlotLobbyGrid({ onOpenGame }: Props) {
  return (
    <div className="slot-lobby-grid" role="list">
      {SLOT_CATALOG.map((game) => (
        <SlotLobbyCard key={game.id} game={game} onOpen={onOpenGame} />
      ))}
    </div>
  );
}
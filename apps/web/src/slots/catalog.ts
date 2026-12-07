import { SLOT_SPIN_COST_COINS } from "@tapforge/shared";

export type SlotGameId = "forge-smith";

export type SlotCatalogId = SlotGameId | string;

export type SlotLobbyBadge = "new" | "hot";

export type SlotCatalogEntry = {
  id: SlotCatalogId;
  title: string;
  provider: string;
  minBetCoins: number;
  badge?: SlotLobbyBadge;
  playable: boolean;
  /** CSS-модификатор обложки */
  cover: string;
  coverImage?: string;
};

export const SLOT_CATALOG: SlotCatalogEntry[] = [
  {
    id: "forge-smith",
    title: "Кузнец",
    provider: "TapForge",
    minBetCoins: SLOT_SPIN_COST_COINS,
    badge: "new",
    playable: true,
    cover: "forge-smith",
    coverImage: "/forge-hero.jpg",
  },
  {
    id: "temple-luck",
    title: "Храм удачи",
    provider: "TapForge",
    minBetCoins: 25,
    badge: "hot",
    playable: false,
    cover: "temple-luck",
  },
  {
    id: "candy-rush",
    title: "Конфетный взрыв",
    provider: "TapForge",
    minBetCoins: 25,
    playable: false,
    cover: "candy-rush",
  },
  {
    id: "storm-gods",
    title: "Боги грома",
    provider: "TapForge",
    minBetCoins: 50,
    playable: false,
    cover: "storm-gods",
  },
  {
    id: "book-sands",
    title: "Книга песков",
    provider: "TapForge",
    minBetCoins: 25,
    playable: false,
    cover: "book-sands",
  },
  {
    id: "neon-city",
    title: "Неон-град",
    provider: "TapForge",
    minBetCoins: 40,
    playable: false,
    cover: "neon-city",
  },
];

export function isPlayableSlotId(id: SlotCatalogId): id is SlotGameId {
  return id === "forge-smith";
}
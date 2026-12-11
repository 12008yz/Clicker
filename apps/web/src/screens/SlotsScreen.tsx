import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { MeResponse } from "@tapforge/shared";
import { SlotLobbyGrid } from "../components/SlotLobbyGrid";

const ForgeSmithSlotGame = lazy(() =>
  import("../slots/ForgeSmithSlotGame").then((m) => ({
    default: m.ForgeSmithSlotGame,
  })),
);
import {
  SLOT_CATALOG,
  isPlayableSlotId,
  type SlotGameId,
} from "../slots/catalog";
import "./SlotsScreen.css";

type Props = {
  token: string;
  me: MeResponse;
  active: boolean;
  pendingTaps?: number;
  beforeSpend?: () => Promise<boolean>;
  onProfile: (patch: { coins: string }) => void;
  onInGameChange?: (inGame: boolean) => void;
};

export function SlotsScreen({
  token,
  me,
  active,
  pendingTaps = 0,
  beforeSpend,
  onProfile,
  onInGameChange,
}: Props) {
  const [activeGame, setActiveGame] = useState<SlotGameId | null>(null);
  const profileCoinsRef = useRef(me.profile.coins);
  profileCoinsRef.current = me.profile.coins;

  useEffect(() => {
    if (!active) setActiveGame(null);
  }, [active]);

  useEffect(() => {
    onInGameChange?.(activeGame != null);
    return () => onInGameChange?.(false);
  }, [activeGame, onInGameChange]);

  const openGame = (id: string) => {
    if (isPlayableSlotId(id)) setActiveGame(id);
  };

  const activeMeta = activeGame
    ? SLOT_CATALOG.find((g) => g.id === activeGame)
    : null;

  if (activeGame === "forge-smith" && activeMeta) {
    return (
      <div className="slots-screen slots-screen--in-game">
        <header className="slots-game-bar">
          <button
            type="button"
            className="slots-game-bar__back"
            onClick={() => setActiveGame(null)}
          >
            ← Зал
          </button>
          <div className="slots-game-bar__meta">
            <h1 className="slots-game-bar__title">{activeMeta.title}</h1>
            <p className="slots-game-bar__provider muted">{activeMeta.provider}</p>
          </div>
        </header>
        <Suspense
          fallback={<p className="muted center slots-screen__loading">Загрузка…</p>}
        >
          <ForgeSmithSlotGame
            token={token}
            coins={me.profile.coins}
            readProfileCoins={() => BigInt(profileCoinsRef.current)}
            pendingTaps={pendingTaps}
            beforeSpend={beforeSpend}
            onProfile={onProfile}
          />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="slots-screen slots-screen--lobby">
      <header className="slots-screen__head">
        <h1 className="slots-screen__title">Слоты</h1>
      </header>
      <SlotLobbyGrid onOpenGame={openGame} />
    </div>
  );
}
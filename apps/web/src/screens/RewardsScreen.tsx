import { useEffect, useRef, useState } from "react";
import type { MeResponse } from "@tapforge/shared";
import type { LootStatusResponse } from "@tapforge/shared";
import { LootPlayPanel } from "../components/LootPlayPanel";
import { fetchLootStatus } from "../api";
import "./RewardsScreen.css";

type Props = {
  token: string;
  me: MeResponse;
  active: boolean;
  pendingTaps?: number;
  beforeSpend?: () => Promise<boolean>;
  onProfile: (patch: { coins: string }) => void;
};

export function RewardsScreen({
  token,
  me,
  active,
  pendingTaps = 0,
  beforeSpend,
  onProfile,
}: Props) {
  const [lootStatus, setLootStatus] = useState<LootStatusResponse | null>(null);

  useEffect(() => {
    if (!active) return;
    void fetchLootStatus(token)
      .then(setLootStatus)
      .catch(() => {
        /* optional */
      });
  }, [active, token]);

  const coinsBalance = BigInt(me.profile.coins);
  const profileCoinsRef = useRef(me.profile.coins);
  profileCoinsRef.current = me.profile.coins;

  return (
    <div className="rewards-screen">
      <header className="rewards-screen__head">
        <h2 className="rewards-screen__club-title">Лавка призов</h2>
        <p className="screen-sub">
          Колесо и сундуки за золото. Подарки и NFT — «Вывод» в шапке; золото — «Пополнить».
        </p>
      </header>

      <section className="rewards-loot-step">
        <LootPlayPanel
          token={token}
          coinsBalance={coinsBalance}
          readProfileCoins={() => BigInt(profileCoinsRef.current)}
          status={lootStatus}
          pendingTaps={pendingTaps}
          beforeSpend={beforeSpend}
          onStatus={setLootStatus}
          onProfile={onProfile}
        />
      </section>
    </div>
  );
}
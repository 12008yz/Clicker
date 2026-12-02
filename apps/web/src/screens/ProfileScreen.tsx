import { useCallback, useEffect, useState } from "react";
import type { CosmeticItem, MeResponse } from "@tapforge/shared";
import {
  claimChest,
  fetchCosmetics,
  fetchMe,
  patchCosmeticEquipped,
} from "../api";
import "./ProfileScreen.css";

type Props = {
  token: string;
  me: MeResponse;
  active: boolean;
  onMe: (me: MeResponse) => void;
};

export function ProfileScreen({ token, me, active, onMe }: Props) {
  const [catalog, setCatalog] = useState<CosmeticItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [chestBusy, setChestBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await fetchCosmetics(token);
      setCatalog(list);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!active) return;
    void load();
  }, [active, load]);

  const onEquip = async (cosmeticId: string, equipped: boolean) => {
    setBusy(cosmeticId);
    try {
      const fresh = await patchCosmeticEquipped(token, cosmeticId, equipped);
      onMe(fresh);
      await load();
    } finally {
      setBusy(null);
    }
  };

  const onChest = async () => {
    setChestBusy(true);
    try {
      await claimChest(token);
      onMe(await fetchMe(token));
    } finally {
      setChestBusy(false);
    }
  };

  const chest = me.chest;
  const pct = Math.min(100, (chest.progress / chest.target) * 100);

  return (
    <div className="profile-screen">
      <header>
        <h2>Профиль</h2>
        <p className="muted small">
          Серия {me.profile.streakDays} дн. · экипировка и сундук недели
        </p>
      </header>

      <section className="profile-card">
        <h3>Сундук недели</h3>
        <p className="muted small">
          {chest.weekStart} · {chest.progress}/{chest.target} кликов
        </p>
        <div className="profile-bar">
          <div className="profile-bar__fill" style={{ width: `${pct}%` }} />
        </div>
        {chest.claimed ? (
          <p className="muted small">Сундук этой недели уже открыт.</p>
        ) : (
          <button
            type="button"
            className="btn-primary"
            disabled={!chest.canClaim || chestBusy}
            onClick={() => void onChest()}
          >
            {chestBusy ? "…" : "Открыть сундук"}
          </button>
        )}
      </section>

      <section className="profile-card">
        <h3>Косметика</h3>
        {loading ? (
          <p className="muted">Загрузка…</p>
        ) : (
          <ul className="profile-cosmetics">
            {catalog.map((c) => (
              <li key={c.id}>
                <div>
                  <strong>{c.title}</strong>
                  <p className="muted small">{c.description}</p>
                </div>
                {c.owned ? (
                  <button
                    type="button"
                    disabled={busy === c.id}
                    onClick={() =>
                      void onEquip(c.id, !c.equipped)
                    }
                  >
                    {c.equipped ? "Снять" : "Надеть"}
                  </button>
                ) : (
                  <span className="muted small">Не получено</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
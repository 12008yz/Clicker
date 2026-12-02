import { useCallback, useEffect, useRef, useState } from "react";
import { APP_NAME, type LegalDocId } from "@tapforge/shared";
import { LegalOverlay } from "./components/LegalOverlay";
import { BottomNav, type Tab } from "./components/BottomNav";
import { SummaryModal } from "./components/SummaryModal";
import { useAuth } from "./hooks/useAuth";
import { postClick, postSync } from "./api";
import { GameScreen } from "./screens/GameScreen";
import { ShopScreen } from "./screens/ShopScreen";
import { QuestsScreen } from "./screens/QuestsScreen";
import { LeaderboardScreen } from "./screens/LeaderboardScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import "./App.css";

function legalFromHash(): LegalDocId | null {
  if (window.location.hash === "#legal/privacy") return "privacy";
  if (window.location.hash === "#legal/terms") return "terms";
  return null;
}

export function App() {
  const { token, me, setMe, mode, error, loading, refreshMe } = useAuth();
  const [tab, setTab] = useState<Tab>("game");
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(() =>
    legalFromHash(),
  );
  const [tapping, setTapping] = useState(false);
  const [punch, setPunch] = useState(false);
  const [lastEarned, setLastEarned] = useState<string | null>(null);
  const comboTierRef = useRef(0);
  const [summary, setSummary] = useState<{
    offline: string;
    autoclick: string;
  } | null>(null);

  const runSync = useCallback(
    async (allowSummaryModal: boolean) => {
      if (!token) return;
      try {
        const data = await postSync(token);
        await refreshMe(token);
        if (allowSummaryModal && data.showSummary) {
          setSummary({
            offline: data.offlineEarned,
            autoclick: data.autoclickEarned,
          });
        }
      } catch {
        /* ignore heartbeat errors */
      }
    },
    [token, refreshMe],
  );

  useEffect(() => {
    if (!token || loading) return;
    void runSync(true);
    const id = setInterval(() => void runSync(false), 20_000);
    return () => clearInterval(id);
  }, [token, loading, runSync]);

  useEffect(() => {
    if (me) comboTierRef.current = me.combo.tier;
  }, [me]);

  useEffect(() => {
    const onHash = () => {
      const doc = legalFromHash();
      setLegalDoc(doc);
      if (doc) setTab("mine");
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const onTap = async () => {
    if (!token || !me || tapping) return;
    setTapping(true);
    setPunch(true);
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");
    try {
      const res = await postClick(token, 1);
      setLastEarned(res.earned);
      if (res.combo.tier > comboTierRef.current) {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
      }
      comboTierRef.current = res.combo.tier;
      setMe((prev) =>
        prev
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                ...res.profile,
                streakDays: res.streakDays,
                streakFireTier: res.streakFireTier,
              },
              combo: res.combo,
              chest: res.chest,
            }
          : prev,
      );
      setTimeout(() => setLastEarned(null), 600);
      setTimeout(() => setPunch(false), 100);
    } catch {
      setPunch(false);
    } finally {
      setTapping(false);
    }
  };

  if (loading) {
    return (
      <div className="app-shell">
        <p className="muted center">Загрузка {APP_NAME}…</p>
      </div>
    );
  }

  if (error || !token || !me) {
    return (
      <div className="app-shell">
        <p className="error center">{error ?? "auth_required"}</p>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-user muted small">
        {me.user.firstName ?? "Игрок"}
        {me.user.username ? ` · @${me.user.username}` : ""}
        <span className="app-user__mode">
          {mode === "telegram" ? " · TG" : " · mock"}
        </span>
      </header>
      {summary && (
        <SummaryModal
          offline={summary.offline}
          autoclick={summary.autoclick}
          onClose={() => setSummary(null)}
        />
      )}
      {legalDoc && (
        <LegalOverlay
          docId={legalDoc}
          onClose={() => {
            history.replaceState(
              null,
              "",
              `${window.location.pathname}${window.location.search}`,
            );
            setLegalDoc(null);
          }}
        />
      )}

      <main className="app-main">
        {tab === "game" && (
          <GameScreen
            me={me}
            onTap={() => void onTap()}
            onBoost={() => setTab("shop")}
            tapping={tapping}
            punch={punch}
            lastEarned={lastEarned}
            comboMult={me.combo.mult}
            comboTier={me.combo.tier}
          />
        )}
        {tab === "mine" && token && (
          <ProfileScreen
            token={token}
            me={me}
            active={tab === "mine"}
            onMe={(next) => setMe(next)}
          />
        )}
        {tab === "friends" && token && (
          <LeaderboardScreen token={token} active={tab === "friends"} />
        )}
        {tab === "rewards" && token && (
          <QuestsScreen
            token={token}
            active={tab === "rewards"}
            onCoinsChange={(coins) =>
              setMe((prev) =>
                prev ? { ...prev, profile: { ...prev.profile, coins } } : prev,
              )
            }
            onStreakMaybe={() => void refreshMe(token)}
          />
        )}
        {tab === "shop" && (
          <ShopScreen
            token={token}
            onPurchased={() => void refreshMe(token)}
          />
        )}
      </main>

      <BottomNav tab={tab} onTab={setTab} />
    </div>
  );
}
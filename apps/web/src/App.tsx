import { useCallback, useEffect, useRef, useState } from "react";
import type { LegalDocId } from "@tapforge/shared";
import { LegalOverlay } from "./components/LegalOverlay";
import { BottomNav, type Tab } from "./components/BottomNav";
import { SplashScreen } from "./components/SplashScreen";
import { SummaryModal } from "./components/SummaryModal";
import { useAuth } from "./hooks/useAuth";
import { useComboDisplay } from "./hooks/useComboDisplay";
import { useTapBurst } from "./hooks/useTapBurst";
import { postSync } from "./api";
import { GameScreen } from "./screens/GameScreen";
import { ShopScreen } from "./screens/ShopScreen";
import { RewardsScreen } from "./screens/RewardsScreen";
import { QuestsModal } from "./components/QuestsModal";
import { fetchQuestsToday } from "./api";
import { LeaderboardScreen } from "./screens/LeaderboardScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { AppTopBar } from "./components/AppTopBar";
import "./App.css";

function legalFromHash(): LegalDocId | null {
  if (window.location.hash === "#legal/privacy") return "privacy";
  if (window.location.hash === "#legal/terms") return "terms";
  return null;
}

export function App() {
  const { token, me, setMe, error, loading, refreshMe } = useAuth();
  const [tab, setTab] = useState<Tab>("game");
  const [questsOpen, setQuestsOpen] = useState(false);
  const [questsBadge, setQuestsBadge] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(() =>
    legalFromHash(),
  );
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
    const afterPaint = window.setTimeout(() => void runSync(true), 50);
    const id = setInterval(() => void runSync(false), 20_000);
    return () => {
      clearTimeout(afterPaint);
      clearInterval(id);
    };
  }, [token, loading, runSync]);

  useEffect(() => {
    if (me) comboTierRef.current = me.combo.tier;
  }, [me]);

  useEffect(() => {
    if (!token || tab !== "game") return;
    let cancelled = false;
    void fetchQuestsToday(token)
      .then((data) => {
        if (cancelled) return;
        const claimable = data.quests.some(
          (q) => q.completed && !q.claimed,
        );
        setQuestsBadge(claimable);
      })
      .catch(() => {
        /* ignore */
      });
    return () => {
      cancelled = true;
    };
  }, [token, tab, me?.profile.coins]);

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

  const { onTap, punch, tapFloats, displayCoins, canTap, tired, queueLen, tapSeq } =
    useTapBurst({
      token,
      me,
      setMe,
      comboTierRef,
    });

  const comboDisplay = useComboDisplay(me?.combo ?? { streak: 0, tier: 0, mult: 1 }, tapSeq);

  if (loading) {
    return <SplashScreen />;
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
      {summary && (
        <SummaryModal
          offline={summary.offline}
          autoclick={summary.autoclick}
          onClose={() => setSummary(null)}
        />
      )}
      {questsOpen && token && (
        <QuestsModal
          token={token}
          onClose={() => {
            setQuestsOpen(false);
            void fetchQuestsToday(token)
              .then((data) => {
                setQuestsBadge(
                  data.quests.some((q) => q.completed && !q.claimed),
                );
              })
              .catch(() => {
                /* ignore */
              });
          }}
          onCoinsChange={(coins) =>
            setMe((prev) =>
              prev ? { ...prev, profile: { ...prev.profile, coins } } : prev,
            )
          }
          onRefreshMe={() => void refreshMe(token)}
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

      <AppTopBar
        me={me}
        coinsDisplay={tab === "game" ? displayCoins : me.profile.coins}
        onOpenShop={() => setTab("shop")}
        onOpenRewards={() => setTab("rewards")}
      />

      <main
        className={`app-main${tab === "game" ? " app-main--forge" : ""}`}
      >
        {tab === "game" && (
          <GameScreen
            me={me}
            onTap={onTap}
            onBoost={() => setTab("shop")}
            onQuests={() => setQuestsOpen(true)}
            questsBadge={questsBadge}
            canTap={canTap}
            tired={tired}
            pendingTaps={queueLen}
            punch={punch}
            tapFloats={tapFloats}
            comboDisplayMult={comboDisplay.displayMult}
            comboVisible={comboDisplay.visible}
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
          <RewardsScreen
            token={token}
            me={me}
            active={tab === "rewards"}
            onProfile={({ coins, diamonds }) =>
              setMe((prev) =>
                prev
                  ? { ...prev, profile: { ...prev.profile, coins, diamonds } }
                  : prev,
              )
            }
          />
        )}
        {tab === "shop" && me && (
          <ShopScreen
            token={token}
            me={me}
            onPurchased={() => void refreshMe(token)}
          />
        )}
      </main>

      <BottomNav tab={tab} onTab={setTab} />
    </div>
  );
}
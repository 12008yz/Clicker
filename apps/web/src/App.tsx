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
import { TabPane } from "./components/TabPane";
import "./App.css";

const AUTH_ERROR_RU: Record<string, string> = {
  auth_required: "Нужен вход в игру.",
  session_expired: "Сессия устарела — закрой и снова открой Mini App из Telegram.",
  bot_token_invalid:
    "Вход через Telegram не прошёл. На сервере должен быть верный BOT_TOKEN (в логах API видно 401).",
  open_from_telegram: "Открой игру кнопкой «Играть» в боте, не по прямой ссылке.",
  invalid_init_data: "Не удалось проверить Telegram — перезапусти Mini App.",
  telegram_init_data_missing: "Нет данных Telegram. Открой Mini App из бота.",
  request_timeout:
    "Сервер не отвечает. Закрой Mini App, подожди 10 сек и снова «Играть» в боте.",
};

function authErrorMessage(code: string | null): string {
  if (!code) return AUTH_ERROR_RU.auth_required;
  return AUTH_ERROR_RU[code] ?? code;
}

function legalFromHash(): LegalDocId | null {
  if (window.location.hash === "#legal/privacy") return "privacy";
  if (window.location.hash === "#legal/terms") return "terms";
  return null;
}

export function App() {
  const { token, me, setMe, error, loading, refreshMe } = useAuth();
  const [tab, setTab] = useState<Tab>("game");
  const tabSwitchLock = useRef(false);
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

  const { onTap, punch, tapFloats, displayCoins, canTap, tired, queueLen, tapSeq, flushClickQueue } =
    useTapBurst({
      token,
      me,
      setMe,
      comboTierRef,
      gameActive: tab === "game",
    });

  const queueLenRef = useRef(queueLen);
  queueLenRef.current = queueLen;

  useEffect(() => {
    if (tab !== "rewards" || queueLen <= 0) return;
    void flushClickQueue();
    // Только при входе на «Лавку», не на каждое изменение queueLen (иначе шторм запросов).
    // eslint-disable-next-line react-hooks/exhaustive-deps -- queueLen намеренно снят с deps
  }, [tab, flushClickQueue]);

  useEffect(() => {
    if (!token || loading) return;
    if (queueLen > 0) return;
    const afterPaint = window.setTimeout(() => {
      if (queueLenRef.current > 0) return;
      void runSync(true);
    }, 50);
    const id = setInterval(() => {
      if (queueLenRef.current > 0) return;
      void runSync(false);
    }, 20_000);
    return () => {
      clearTimeout(afterPaint);
      clearInterval(id);
    };
  }, [token, loading, runSync, queueLen]);

  useEffect(() => {
    if (me) comboTierRef.current = me.combo.tier;
  }, [me]);

  useEffect(() => {
    if (!token) return;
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
  }, [token, me?.profile.coins]);

  const onTab = useCallback((next: Tab) => {
    if (next === tab) return;
    if (tabSwitchLock.current) return;
    tabSwitchLock.current = true;
    setTab(next);
    window.setTimeout(() => {
      tabSwitchLock.current = false;
    }, 140);
  }, [tab]);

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

  const comboDisplay = useComboDisplay(me?.combo ?? { streak: 0, tier: 0, mult: 1 }, tapSeq);

  if (loading) {
    return <SplashScreen />;
  }

  if (error || !token || !me) {
    return (
      <div className="app-shell">
        <p className="error center">{authErrorMessage(error)}</p>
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

      <main
        className={`app-main${tab === "game" ? " app-main--forge" : ""}`}
      >
        <TabPane visible={tab === "game"}>
          <GameScreen
            me={me}
            onTap={onTap}
            onBoost={() => onTab("shop")}
            onQuests={() => setQuestsOpen(true)}
            questsBadge={questsBadge}
            canTap={canTap}
            tired={tired}
            pendingTaps={queueLen}
            punch={punch}
            tapFloats={tapFloats}
            displayCoins={displayCoins}
            comboDisplayMult={comboDisplay.displayMult}
            comboVisible={comboDisplay.visible}
          />
        </TabPane>
        <TabPane visible={tab === "mine"}>
          <ProfileScreen
            token={token}
            me={me}
            onMe={(next) => setMe(next)}
          />
        </TabPane>
        <TabPane visible={tab === "friends"}>
          <LeaderboardScreen
            token={token}
            onOpenMyProfile={() => onTab("mine")}
          />
        </TabPane>
        <TabPane visible={tab === "rewards"}>
          <RewardsScreen
            token={token}
            me={me}
            active={tab === "rewards"}
            pendingTaps={queueLen}
            beforeSpend={flushClickQueue}
            onProfile={({ coins, diamonds }) =>
              setMe((prev) =>
                prev
                  ? { ...prev, profile: { ...prev.profile, coins, diamonds } }
                  : prev,
              )
            }
          />
        </TabPane>
        <TabPane visible={tab === "shop"}>
          <ShopScreen
            token={token}
            me={me}
            onPurchased={() => void refreshMe(token)}
          />
        </TabPane>
      </main>

      <BottomNav tab={tab} onTab={onTab} />
    </div>
  );
}
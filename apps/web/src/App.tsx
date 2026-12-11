import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { isLegalDocId, type LegalDocId, type LootReward } from "@tapforge/shared";
import {
  buildCaseRouletteSequence,
  LOOT_CASE_STANDARD_ID,
} from "@tapforge/shared";
import { LegalOverlay } from "./components/LegalOverlay";
import { BottomNav, type Tab } from "./components/BottomNav";
import { SplashScreen } from "./components/SplashScreen";
import { SummaryModal } from "./components/SummaryModal";
import { CasesAwaitModal } from "./components/CasesAwaitModal";
import { useAuth } from "./hooks/useAuth";
import { useComboDisplay } from "./hooks/useComboDisplay";
import { useTapBurst } from "./hooks/useTapBurst";
import { fetchLootStatus, fetchMe, postSync } from "./api";
import { GameScreen } from "./screens/GameScreen";
import { CashierModal } from "./components/CashierModal";
import { WithdrawModal } from "./components/WithdrawModal";
import { QuestsModal } from "./components/QuestsModal";
import { fetchQuestsToday } from "./api";
import { TabPane } from "./components/TabPane";
import { WalletHeader } from "./components/WalletHeader";
import { HomeOnboardingTour } from "./components/HomeOnboardingTour";
import { CaseOpenRoulette } from "./components/CaseOpenRoulette";
import { LootPrizeReveal } from "./components/LootPrizeReveal";
import { SLOTS_TAB_ENABLED } from "./lib/features";
import { isHomeTourCompleted } from "./lib/homeTour";
import { applySyncToMe } from "./lib/applySyncProfile";
import { bootstrapAppSession } from "./lib/appBoot";
import { refreshMeAfterStarsPurchase } from "./lib/afterStarsPurchase";
import {
  markCasesAwaitPromptShown,
  pickCasesAwaitAvailability,
  shouldShowCasesAwaitPrompt,
  type CasesAwaitAvailability,
} from "./lib/casesAwaitPrompt";
import {
  ensureAppAssetsPreloaded,
  subscribeAppPreloadProgress,
} from "./lib/preloadAssets";
import "./App.css";

const ProfileScreen = lazy(() =>
  import("./screens/ProfileScreen").then((m) => ({ default: m.ProfileScreen })),
);
const LeaderboardScreen = lazy(() =>
  import("./screens/LeaderboardScreen").then((m) => ({
    default: m.LeaderboardScreen,
  })),
);
const RewardsScreen = lazy(() =>
  import("./screens/RewardsScreen").then((m) => ({ default: m.RewardsScreen })),
);
const SlotsScreen = lazy(() =>
  import("./screens/SlotsScreen").then((m) => ({ default: m.SlotsScreen })),
);

function TabPaneFallback() {
  return (
    <p className="muted center" style={{ padding: 24 }}>
      Загрузка…
    </p>
  );
}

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
  mock_disabled:
    "Локальный вход выключен. В .env включи DEV_ALLOW_MOCK_AUTH=1 и перезапусти API.",
  api_method_not_allowed:
    "API недоступен (405). Запусти pnpm dev и открывай http://localhost:5173",
};

function authErrorMessage(code: string | null): string {
  if (!code) return AUTH_ERROR_RU.auth_required;
  return AUTH_ERROR_RU[code] ?? code;
}

function legalFromHash(): LegalDocId | null {
  const match = window.location.hash.match(/^#legal\/([a-z]+)$/);
  if (!match) return null;
  const id = match[1];
  return isLegalDocId(id) ? id : null;
}

export function App() {
  const { token, me, setMe, error, loading, refreshMe, applyToken, loginMockDev } =
    useAuth();
  const [tab, setTab] = useState<Tab>("game");
  const [visitedTabs, setVisitedTabs] = useState<Set<Tab>>(
    () => new Set<Tab>(["game"]),
  );
  const [slotInGame, setSlotInGame] = useState(false);
  const [cashierOpen, setCashierOpen] = useState(false);
  const [cashierExpandBoosts, setCashierExpandBoosts] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const tabSwitchLock = useRef(false);
  const mainScrollRef = useRef<HTMLElement>(null);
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
  const [homeTourOpen, setHomeTourOpen] = useState(false);
  const [bootState, setBootState] = useState<"idle" | "running" | "ready">("idle");
  const [assetsReady, setAssetsReady] = useState(false);
  const [splashProgress, setSplashProgress] = useState<number | undefined>(
    undefined,
  );
  const [shellEntered, setShellEntered] = useState(false);
  const [casesAwait, setCasesAwait] = useState<CasesAwaitAvailability | null>(
    null,
  );
  const [casesAwaitOpen, setCasesAwaitOpen] = useState(false);
  const [signupMilestoneRoulette, setSignupMilestoneRoulette] = useState<{
    items: LootReward[];
    winIndex: number;
  } | null>(null);
  const [signupMilestonePrize, setSignupMilestonePrize] =
    useState<LootReward | null>(null);
  const pendingSignupMilestoneRewardRef = useRef<LootReward | null>(null);
  const skippedInitialSyncRef = useRef(false);
  const skipNextQuestsFetchRef = useRef(false);

  const {
    onTap,
    punch,
    tapFloats,
    displayBalance,
    canTap,
    canTapNow,
    tired,
    queueLen,
    tapSeq,
    flushClickQueue,
    reconcileMeFromServer,
  } = useTapBurst({
    token,
    me,
    setMe,
    comboTierRef,
    gameActive: tab === "game",
    onSignupMilestoneReward: (reward) => {
      pendingSignupMilestoneRewardRef.current = reward;
      setSignupMilestoneRoulette(
        buildCaseRouletteSequence(
          LOOT_CASE_STANDARD_ID,
          reward,
          () => Math.random(),
        ),
      );
    },
  });

  const finishSignupMilestoneCase = useCallback(() => {
    const reward = pendingSignupMilestoneRewardRef.current;
    pendingSignupMilestoneRewardRef.current = null;
    setSignupMilestoneRoulette(null);
    if (reward) setSignupMilestonePrize(reward);
  }, []);

  useEffect(() => {
    const unsub = subscribeAppPreloadProgress(({ done, total }) => {
      if (total <= 0) return;
      setSplashProgress(Math.round((done / total) * 100));
    });
    void ensureAppAssetsPreloaded()
      .then(() => {
        setAssetsReady(true);
        setSplashProgress(100);
      })
      .catch(() => {
        setAssetsReady(true);
      });
    return unsub;
  }, []);

  const queueLenRef = useRef(queueLen);
  queueLenRef.current = queueLen;

  const runSync = useCallback(async (allowSummaryModal: boolean) => {
    if (!token) return;
    try {
      const data = await postSync(token);
      if (queueLenRef.current <= 0) {
        setMe((prev) => (prev ? applySyncToMe(prev, data) : prev));
      }
      if (allowSummaryModal && data.showSummary) {
        setSummary({
          offline: data.offlineEarned,
          autoclick: data.autoclickEarned,
        });
      }
    } catch {
      /* ignore heartbeat errors */
    }
  }, [token, setMe]);
  const [leaderboardTapClear, setLeaderboardTapClear] = useState(0);
  const prevQueueLenRef = useRef(0);

  useEffect(() => {
    const prev = prevQueueLenRef.current;
    prevQueueLenRef.current = queueLen;
    if (prev > 0 && queueLen === 0) {
      setLeaderboardTapClear((n) => n + 1);
    }
  }, [queueLen]);

  useEffect(() => {
    if (tab !== "rewards" || queueLen <= 0) return;
    void flushClickQueue();
    // Только при входе на «Лавку», не на каждое изменение queueLen (иначе шторм запросов).
    // eslint-disable-next-line react-hooks/exhaustive-deps -- queueLen намеренно снят с deps
  }, [tab, flushClickQueue]);

  useEffect(() => {
    if (loading) {
      setBootState("idle");
      setShellEntered(false);
      setCasesAwait(null);
      setCasesAwaitOpen(false);
      skipNextQuestsFetchRef.current = false;
      return;
    }
    if (error || !token || !me) {
      setBootState("ready");
      setShellEntered(true);
      return;
    }

    let cancelled = false;
    setBootState("running");
    setShellEntered(false);

    const finishBoot = () => {
      if (cancelled) return;
      setBootState("ready");
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setShellEntered(true));
      });
    };

    const sessionMe = me;
    void bootstrapAppSession(token, sessionMe)
      .then((boot) => {
        if (cancelled) return;
        if (boot.me) reconcileMeFromServer(boot.me);
        if (boot.summary) {
          const total =
            BigInt(boot.summary.offline) + BigInt(boot.summary.autoclick);
          if (total > 0n) setSummary(boot.summary);
        }
        setQuestsBadge(boot.questsClaimable);
        skipNextQuestsFetchRef.current = true;
        skippedInitialSyncRef.current = true;
        const deferCasesForTour =
          boot.me != null && !isHomeTourCompleted(boot.me.user.id);
        if (
          boot.casesAwait &&
          boot.me &&
          shouldShowCasesAwaitPrompt(boot.me.user.id)
        ) {
          setCasesAwait(boot.casesAwait);
          setCasesAwaitOpen(!deferCasesForTour);
        } else {
          setCasesAwait(null);
          setCasesAwaitOpen(false);
        }
        finishBoot();
      })
      .catch(() => {
        skippedInitialSyncRef.current = false;
        finishBoot();
      });

    return () => {
      cancelled = true;
    };
  }, [loading, error, token, me?.user.id, reconcileMeFromServer]);

  useEffect(() => {
    if (!token || loading || bootState !== "ready") return;
    if (queueLen > 0) return;
    const afterPaint = window.setTimeout(() => {
      if (queueLenRef.current > 0) return;
      if (skippedInitialSyncRef.current) {
        skippedInitialSyncRef.current = false;
        return;
      }
      void runSync(true);
    }, 400);
    const id = setInterval(() => {
      if (queueLenRef.current > 0) return;
      void runSync(false);
    }, 20_000);
    return () => {
      clearTimeout(afterPaint);
      clearInterval(id);
    };
  }, [token, loading, bootState, runSync, queueLen]);

  useEffect(() => {
    if (!token || bootState !== "ready") return;
    const id = window.setInterval(() => {
      if (queueLenRef.current > 0) return;
      void fetchMe(token)
        .then(reconcileMeFromServer)
        .catch(() => {
          /* ignore */
        });
    }, 300_000);
    return () => window.clearInterval(id);
  }, [token, bootState, reconcileMeFromServer]);

  useEffect(() => {
    if (me) comboTierRef.current = me.combo.tier;
  }, [me]);

  useEffect(() => {
    if (!me) return;
    setHomeTourOpen(!isHomeTourCompleted(me.user.id));
  }, [me?.user.id]);

  useEffect(() => {
    if (homeTourOpen && tab !== "game") setTab("game");
  }, [homeTourOpen, tab]);

  useEffect(() => {
    if (!token || !casesAwaitOpen || !me || summary) return;
    let cancelled = false;
    void fetchLootStatus(token)
      .then((loot) => {
        if (cancelled) return;
        const next = pickCasesAwaitAvailability(
          loot.welcomeCaseAvailable,
          me.chest,
        );
        if (!next) {
          markCasesAwaitPromptShown(me.user.id);
          setCasesAwait(null);
          setCasesAwaitOpen(false);
          return;
        }
        setCasesAwait(next);
      })
      .catch(() => {
        /* keep boot snapshot */
      });
    return () => {
      cancelled = true;
    };
  }, [
    token,
    casesAwaitOpen,
    me?.chest.canClaim,
    me?.chest.claimed,
    me?.user.id,
    summary,
  ]);

  useEffect(() => {
    if (!token || bootState !== "ready") return;
    if (skipNextQuestsFetchRef.current) {
      skipNextQuestsFetchRef.current = false;
      return;
    }
    let cancelled = false;
    const id = window.setTimeout(() => {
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
    }, 2_500);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [token, bootState, me?.profile.coins]);

  const scrollMainToTop = useCallback((smooth = true) => {
    const el = mainScrollRef.current;
    if (!el) return;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    el.scrollTo({
      top: 0,
      left: 0,
      behavior: smooth && !reduceMotion ? "smooth" : "auto",
    });
  }, []);

  const onTab = useCallback(
    (next: Tab) => {
      if (!SLOTS_TAB_ENABLED && next === "slots") return;
      if (next === tab) return;
      if (tabSwitchLock.current) return;
      tabSwitchLock.current = true;
      setVisitedTabs((prev) => {
        if (prev.has(next)) return prev;
        const nextSet = new Set(prev);
        nextSet.add(next);
        return nextSet;
      });
      setTab(next);
      window.setTimeout(() => {
        tabSwitchLock.current = false;
      }, 140);
    },
    [tab],
  );

  useEffect(() => {
    const id = window.requestAnimationFrame(() => scrollMainToTop(true));
    return () => window.cancelAnimationFrame(id);
  }, [tab, scrollMainToTop]);

  useEffect(() => {
    if (!SLOTS_TAB_ENABLED && tab === "slots") setTab("game");
  }, [tab]);

  useEffect(() => {
    const onHash = () => {
      const doc = legalFromHash();
      setLegalDoc(doc);
      if (doc) {
        setVisitedTabs((prev) => {
          if (prev.has("mine")) return prev;
          const next = new Set(prev);
          next.add("mine");
          return next;
        });
        setTab("mine");
      }
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const comboDisplay = useComboDisplay(me?.combo ?? { streak: 0, tier: 0, mult: 1 }, tapSeq);

  const closeCasesAwait = useCallback(() => {
    if (me) markCasesAwaitPromptShown(me.user.id);
    setCasesAwaitOpen(false);
  }, [me]);

  const finishHomeTour = useCallback(() => {
    setHomeTourOpen(false);
    if (!me) return;
    if (
      casesAwait != null &&
      (casesAwait.daily || casesAwait.weekly) &&
      shouldShowCasesAwaitPrompt(me.user.id)
    ) {
      setCasesAwaitOpen(true);
    }
  }, [me, casesAwait]);

  const goCasesAwaitShop = useCallback(() => {
    closeCasesAwait();
    onTab("rewards");
  }, [closeCasesAwait, onTab]);

  const goCasesAwaitProfile = useCallback(() => {
    closeCasesAwait();
    onTab("mine");
  }, [closeCasesAwait, onTab]);

  const summaryBlocksUi = summary != null;
  const casesAwaitVisible =
    casesAwaitOpen &&
    casesAwait != null &&
    (casesAwait.daily || casesAwait.weekly) &&
    !summaryBlocksUi &&
    !homeTourOpen;

  const awaitingBoot =
    !loading && !error && Boolean(token && me) && bootState !== "ready";

  if (loading || awaitingBoot || !assetsReady) {
    return <SplashScreen progress={splashProgress} />;
  }

  if (error || !token || !me) {
    return (
      <div className="app-shell app-shell--in">
        <p className="error center">{authErrorMessage(error)}</p>
        {import.meta.env.DEV && (
          <div className="center" style={{ marginTop: 16, padding: "0 16px" }}>
            <p className="muted small" style={{ marginBottom: 12 }}>
              Локально: Docker (postgres/redis) +{" "}
              <code style={{ fontSize: "0.85em" }}>pnpm dev</code>, затем{" "}
              <a href="http://localhost:5173/">http://localhost:5173/</a>
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => void loginMockDev().catch(() => {})}
            >
              Dev-вход без Telegram
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`app-shell${shellEntered ? " app-shell--in" : ""}`}>
      {summary && (
        <SummaryModal
          offline={summary.offline}
          autoclick={summary.autoclick}
          onClose={() => setSummary(null)}
        />
      )}
      {casesAwaitVisible && casesAwait && (
        <CasesAwaitModal
          availability={casesAwait}
          onClose={closeCasesAwait}
          onGoShop={goCasesAwaitShop}
          onGoProfile={goCasesAwaitProfile}
        />
      )}
      {homeTourOpen &&
        me &&
        tab === "game" &&
        !summary &&
        !casesAwaitVisible &&
        !slotInGame &&
        !questsOpen &&
        !cashierOpen &&
        !withdrawOpen && (
          <HomeOnboardingTour
            userId={me.user.id}
            onDone={finishHomeTour}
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

      {cashierOpen && token && me && (
        <CashierModal
          token={token}
          me={me}
          expandBoosts={cashierExpandBoosts}
          onClose={() => {
            setCashierOpen(false);
            setCashierExpandBoosts(false);
          }}
          onPurchased={() =>
            void refreshMeAfterStarsPurchase(token, setMe)
              .then((nextToken) => {
                if (nextToken !== token) applyToken(nextToken);
              })
              .catch(() => refreshMe(token).catch(() => undefined))
          }
        />
      )}

      {withdrawOpen && token && (
        <WithdrawModal
          token={token}
          onClose={() => setWithdrawOpen(false)}
        />
      )}

      {signupMilestoneRoulette && (
        <CaseOpenRoulette
          items={signupMilestoneRoulette.items}
          winIndex={signupMilestoneRoulette.winIndex}
          onSettled={finishSignupMilestoneCase}
        />
      )}

      {signupMilestonePrize && (
        <LootPrizeReveal
          reward={signupMilestonePrize}
          sfxOnShow="questComplete"
          onClose={() => setSignupMilestonePrize(null)}
        />
      )}

      <main
        ref={mainScrollRef}
        className={`app-main${tab === "game" ? " app-main--home" : ""}${slotInGame ? " app-main--slot-game" : ""}`}
      >
        <WalletHeader
          balanceDisplay={displayBalance}
          onTopUp={() => {
            setWithdrawOpen(false);
            setCashierExpandBoosts(false);
            setCashierOpen(true);
          }}
          onWithdraw={() => {
            setCashierOpen(false);
            setWithdrawOpen(true);
          }}
        />
        <TabPane visible={tab === "game"}>
          <GameScreen
            me={me}
            active={tab === "game"}
            onTap={onTap}
            onQuests={() => setQuestsOpen(true)}
            questsBadge={questsBadge}
            canTap={canTap}
            canTapNow={canTapNow}
            tired={tired}
            pendingTaps={queueLen}
            punch={punch}
            tapFloats={tapFloats}
            comboDisplayMult={comboDisplay.displayMult}
            comboVisible={comboDisplay.visible}
            onNavigateTab={onTab}
            onOpenBoosts={() => {
              setWithdrawOpen(false);
              setCashierExpandBoosts(true);
              setCashierOpen(true);
            }}
          />
        </TabPane>
        {visitedTabs.has("mine") ? (
          <TabPane visible={tab === "mine"}>
            <Suspense fallback={<TabPaneFallback />}>
              <ProfileScreen
                token={token}
                me={me}
                active={tab === "mine"}
                onMe={(next) => setMe(next)}
              />
            </Suspense>
          </TabPane>
        ) : null}
        {visitedTabs.has("friends") ? (
          <TabPane visible={tab === "friends"}>
            <Suspense fallback={<TabPaneFallback />}>
              <LeaderboardScreen
                token={token}
                active={tab === "friends"}
                activityRevision={tapSeq}
                tapQueueClear={leaderboardTapClear}
                onOpenMyProfile={() => onTab("mine")}
              />
            </Suspense>
          </TabPane>
        ) : null}
        {visitedTabs.has("rewards") ? (
          <TabPane visible={tab === "rewards"}>
            <Suspense fallback={<TabPaneFallback />}>
              <RewardsScreen
                token={token}
                me={me}
                active={tab === "rewards"}
                pendingTaps={queueLen}
                beforeSpend={flushClickQueue}
                onProfile={({ coins }) =>
                  setMe((prev) =>
                    prev
                      ? { ...prev, profile: { ...prev.profile, coins } }
                      : prev,
                  )
                }
              />
            </Suspense>
          </TabPane>
        ) : null}
        {SLOTS_TAB_ENABLED && visitedTabs.has("slots") ? (
          <TabPane visible={tab === "slots"}>
            <Suspense fallback={<TabPaneFallback />}>
              <SlotsScreen
                token={token}
                me={me}
                active={tab === "slots"}
                pendingTaps={queueLen}
                beforeSpend={flushClickQueue}
                onInGameChange={setSlotInGame}
                onProfile={({ coins }) =>
                  setMe((prev) =>
                    prev
                      ? { ...prev, profile: { ...prev.profile, coins } }
                      : prev,
                  )
                }
              />
            </Suspense>
          </TabPane>
        ) : null}
      </main>

      {!slotInGame ? <BottomNav tab={tab} onTab={onTab} /> : null}
    </div>
  );
}
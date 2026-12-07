import { useCallback, useEffect, useRef, useState } from "react";
import {
  CLICK_BATCH_MAX,
  comboMomentumMult,
  estimateProfitPerTap,
  type MeResponse,
} from "@tapforge/shared";
import { fetchMe, postClick } from "../api";
import { formatTapProfit } from "../lib/format";

export type TapFloat = { id: number; amount: string };

type Args = {
  token: string | null;
  me: MeResponse | null;
  setMe: React.Dispatch<React.SetStateAction<MeResponse | null>>;
  comboTierRef: React.MutableRefObject<number>;
  /** Вкладка «Главная» — без фоновых ретраев кликов на других экранах. */
  gameActive?: boolean;
};

export function useTapBurst({
  token,
  me,
  setMe,
  comboTierRef,
  gameActive = true,
}: Args) {
  const queuedRef = useRef(0);
  const flushingRef = useRef(false);
  const gameActiveRef = useRef(gameActive);
  const drainRef = useRef(false);
  gameActiveRef.current = gameActive;
  const [queueLen, setQueueLen] = useState(0);
  const [punch, setPunch] = useState(false);
  const [tapFloats, setTapFloats] = useState<TapFloat[]>([]);
  const [optimisticCoins, setOptimisticCoins] = useState(0n);
  const [tapSeq, setTapSeq] = useState(0);
  const floatIdRef = useRef(0);
  const punchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const failStreakRef = useRef(0);
  const zeroAcceptStreakRef = useRef(0);
  const meRef = useRef(me);
  meRef.current = me;
  const lastTapAtRef = useRef(0);
  const lastClickApplyAtRef = useRef(0);

  const FLUSH_FAIL_GIVE_UP = 12;
  const PENDING_TAP_CAP = 40;
  const FLUSH_RETRY_MAX_MS = 8_000;
  const ME_STALE_GUARD_MS = 3_000;

  /** Не даём устаревшему GET /me откатить энергию/монеты после кликов. */
  const reconcileMeFromServer = useCallback(
    (fresh: MeResponse) => {
      setMe((prev) => {
        if (!prev) return fresh;
        if (queuedRef.current > 0) {
          return {
            ...fresh,
            profile: {
              ...fresh.profile,
              energy: prev.profile.energy,
              coins: prev.profile.coins,
              xp: prev.profile.xp,
              level: prev.profile.level,
            },
            combo: prev.combo,
            chest: prev.chest,
          };
        }
        const recent =
          Date.now() - lastClickApplyAtRef.current < ME_STALE_GUARD_MS ||
          Date.now() - lastTapAtRef.current < ME_STALE_GUARD_MS;
        if (
          recent &&
          (fresh.profile.energy > prev.profile.energy ||
            BigInt(fresh.profile.coins) < BigInt(prev.profile.coins))
        ) {
          return {
            ...fresh,
            profile: {
              ...fresh.profile,
              energy: prev.profile.energy,
              coins: prev.profile.coins,
              xp: prev.profile.xp,
              level: prev.profile.level,
            },
            combo: prev.combo,
          };
        }
        return fresh;
      });
    },
    [setMe],
  );

  const syncQueueState = useCallback(() => {
    setQueueLen(queuedRef.current);
  }, []);

  const pushFloat = useCallback((amount: string) => {
    const id = ++floatIdRef.current;
    setTapFloats((prev) => [...prev.slice(-5), { id, amount }]);
    setTimeout(() => {
      setTapFloats((prev) => prev.filter((f) => f.id !== id));
    }, 920);
  }, []);

  const applyClickResponse = useCallback(
    (
      res: Awaited<ReturnType<typeof postClick>>,
      acceptedClicks: number,
    ) => {
      lastClickApplyAtRef.current = Date.now();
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
              combo: acceptedClicks > 0 ? res.combo : prev.combo,
              chest: acceptedClicks > 0 ? res.chest : prev.chest,
            }
          : prev,
      );
      const remaining = queuedRef.current;
      if (remaining <= 0) {
        setOptimisticCoins(0n);
      } else {
        const current = meRef.current;
        const per = current
          ? Math.max(
              1,
              Math.floor(
                estimateProfitPerTap(current.profile.level) *
                  comboMomentumMult(res.combo.streak + 1),
              ),
            )
          : 1;
        setOptimisticCoins(BigInt(remaining * per));
      }
      if (acceptedClicks > 0 && res.combo.tier > comboTierRef.current) {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
      }
      if (acceptedClicks > 0) {
        comboTierRef.current = res.combo.tier;
      }
    },
    [comboTierRef, setMe],
  );

  const flush = useCallback(async () => {
    if (!token || flushingRef.current || queuedRef.current <= 0) return;
    if (!gameActiveRef.current && !drainRef.current) return;

    flushingRef.current = true;
    try {
      while (queuedRef.current > 0 && token) {
        const batch = Math.min(queuedRef.current, CLICK_BATCH_MAX);
        try {
          const res = await postClick(token, batch);
          const accepted = batch - res.rejected;
          if (accepted <= 0) {
            zeroAcceptStreakRef.current += 1;
            failStreakRef.current += 1;
            if (zeroAcceptStreakRef.current >= 4) {
              zeroAcceptStreakRef.current = 0;
              queuedRef.current = 0;
              syncQueueState();
              setOptimisticCoins(0n);
              if (token) {
                void fetchMe(token)
                  .then(reconcileMeFromServer)
                  .catch(() => {
                    /* ignore */
                  });
              }
            }
            break;
          }
          failStreakRef.current = 0;
          zeroAcceptStreakRef.current = 0;
          queuedRef.current = Math.max(0, queuedRef.current - accepted);
          syncQueueState();
          applyClickResponse(res, accepted);
        } catch {
          failStreakRef.current += 1;
          if (failStreakRef.current >= FLUSH_FAIL_GIVE_UP) {
            queuedRef.current = 0;
            syncQueueState();
            setOptimisticCoins(0n);
            failStreakRef.current = 0;
            if (token) {
              void fetchMe(token)
                .then(reconcileMeFromServer)
                .catch(() => {
                  /* ignore */
                });
            }
          }
          break;
        }
      }
    } finally {
      flushingRef.current = false;
      const mayRetry =
        queuedRef.current > 0 &&
        token &&
        (gameActiveRef.current || drainRef.current);
      if (mayRetry) {
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
        const base = gameActiveRef.current ? 280 : 1200;
        const delay = Math.min(
          FLUSH_RETRY_MAX_MS,
          base * 2 ** Math.min(failStreakRef.current, 4),
        );
        retryTimerRef.current = setTimeout(() => {
          void flush();
        }, delay);
      }
    }
  }, [applyClickResponse, reconcileMeFromServer, syncQueueState, token]);

  /** Дождаться отправки очереди кликов (перед обменом / кейсами — иначе сервер держит lock). */
  const flushClickQueue = useCallback(async (): Promise<boolean> => {
    if (!token || queuedRef.current <= 0) return true;
    drainRef.current = true;
    const deadline = Date.now() + 15_000;
    try {
      while (queuedRef.current > 0 && Date.now() < deadline) {
        await flush();
        if (queuedRef.current > 0 && !flushingRef.current) {
          await new Promise((r) => setTimeout(r, 80));
        }
      }
      return queuedRef.current <= 0;
    } finally {
      drainRef.current = false;
    }
  }, [flush, token]);

  const onTap = useCallback(() => {
    const current = meRef.current;
    if (!token || !current) return;

    const reserved = queuedRef.current;
    if (current.profile.energy - reserved < 1) return;
    if (reserved >= PENDING_TAP_CAP) return;

    lastTapAtRef.current = Date.now();
    queuedRef.current += 1;
    syncQueueState();
    setTapSeq((n) => n + 1);

    setPunch(true);
    if (punchTimerRef.current) clearTimeout(punchTimerRef.current);
    punchTimerRef.current = setTimeout(() => setPunch(false), 100);

    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");

    const estMult = comboMomentumMult(current.combo.streak + reserved + 1);
    const est = estimateProfitPerTap(current.profile.level) * estMult;
    const estStr = formatTapProfit(est);
    pushFloat(estStr);
    if (est >= 1) {
      setOptimisticCoins((prev) => prev + BigInt(Math.floor(est)));
    }

    void flush();
  }, [flush, pushFloat, syncQueueState, token]);

  useEffect(() => {
    return () => {
      if (punchTimerRef.current) clearTimeout(punchTimerRef.current);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);

  const effectiveEnergy = me ? me.profile.energy - queueLen : 0;
  const canTap = effectiveEnergy >= 1;

  const displayCoins = me
    ? (BigInt(me.profile.coins) + optimisticCoins).toString()
    : "0";

  const canTapNow = useCallback(() => {
    const current = meRef.current;
    if (!current) return false;
    return current.profile.energy - queuedRef.current >= 1;
  }, []);

  return {
    onTap,
    punch,
    tapFloats,
    displayCoins,
    canTap,
    canTapNow,
    queueLen,
    tired: !!me && me.profile.energy < 1 && queueLen === 0,
    tapSeq,
    flushClickQueue,
    reconcileMeFromServer,
  };
}
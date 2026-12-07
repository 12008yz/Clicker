import { useCallback, useEffect, useRef, useState } from "react";
import {
  CLICK_BATCH_MAX,
  comboMomentumMult,
  estimateProfitPerTap,
  type MeResponse,
} from "@tapforge/shared";
import { postClick } from "../api";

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
  const meRef = useRef(me);
  meRef.current = me;

  const FLUSH_FAIL_GIVE_UP = 8;
  const FLUSH_RETRY_MAX_MS = 8_000;

  const syncQueueState = useCallback(() => {
    setQueueLen(queuedRef.current);
  }, []);

  const pushFloat = useCallback((amount: string) => {
    const id = ++floatIdRef.current;
    setTapFloats((prev) => [...prev.slice(-5), { id, amount }]);
    setTimeout(() => {
      setTapFloats((prev) => prev.filter((f) => f.id !== id));
    }, 700);
  }, []);

  const applyClickResponse = useCallback(
    (res: Awaited<ReturnType<typeof postClick>>) => {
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
      if (res.combo.tier > comboTierRef.current) {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
      }
      comboTierRef.current = res.combo.tier;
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
          failStreakRef.current = 0;
          queuedRef.current -= batch;
          syncQueueState();
          applyClickResponse(res);
          const accepted = batch - res.rejected;
          if (accepted <= 0) break;
        } catch {
          failStreakRef.current += 1;
          if (failStreakRef.current >= FLUSH_FAIL_GIVE_UP) {
            queuedRef.current = 0;
            syncQueueState();
            setOptimisticCoins(0n);
            failStreakRef.current = 0;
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
        const base = gameActiveRef.current ? 400 : 1200;
        const delay = Math.min(
          FLUSH_RETRY_MAX_MS,
          base * 2 ** Math.min(failStreakRef.current, 4),
        );
        retryTimerRef.current = setTimeout(() => {
          void flush();
        }, delay);
      }
    }
  }, [applyClickResponse, syncQueueState, token]);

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

    queuedRef.current += 1;
    syncQueueState();
    setTapSeq((n) => n + 1);

    setPunch(true);
    if (punchTimerRef.current) clearTimeout(punchTimerRef.current);
    punchTimerRef.current = setTimeout(() => setPunch(false), 100);

    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("light");

    const estMult = comboMomentumMult(current.combo.streak + reserved + 1);
    const est = Math.max(
      1,
      Math.floor(estimateProfitPerTap(current.profile.level) * estMult),
    );
    const estStr = String(est);
    pushFloat(estStr);
    setOptimisticCoins((prev) => prev + BigInt(est));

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

  return {
    onTap,
    punch,
    tapFloats,
    displayCoins,
    canTap,
    queueLen,
    tired: !!me && me.profile.energy < 1 && queueLen === 0,
    tapSeq,
    flushClickQueue,
  };
}
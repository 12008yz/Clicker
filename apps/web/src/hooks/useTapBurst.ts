import { useCallback, useEffect, useRef, useState } from "react";
import {
  CLICK_BATCH_MAX,
  estimateProfitPerTap,
  type MeResponse,
} from "@tapforge/shared";
import { postClick } from "../api";

type Args = {
  token: string | null;
  me: MeResponse | null;
  setMe: React.Dispatch<React.SetStateAction<MeResponse | null>>;
  comboTierRef: React.MutableRefObject<number>;
};

export function useTapBurst({ token, me, setMe, comboTierRef }: Args) {
  const queuedRef = useRef(0);
  const flushingRef = useRef(false);
  const [queueLen, setQueueLen] = useState(0);
  const [punch, setPunch] = useState(false);
  const [lastEarned, setLastEarned] = useState<string | null>(null);
  const [tapSeq, setTapSeq] = useState(0);
  const punchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const earnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const meRef = useRef(me);
  meRef.current = me;

  const syncQueueState = useCallback(() => {
    setQueueLen(queuedRef.current);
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
      if (res.combo.tier > comboTierRef.current) {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred("medium");
      }
      comboTierRef.current = res.combo.tier;
      if (res.earned !== "0") {
        setLastEarned(res.earned);
        if (earnTimerRef.current) clearTimeout(earnTimerRef.current);
        earnTimerRef.current = setTimeout(() => setLastEarned(null), 600);
      }
    },
    [comboTierRef, setMe],
  );

  const flush = useCallback(async () => {
    if (!token || flushingRef.current || queuedRef.current <= 0) return;

    flushingRef.current = true;
    try {
      while (queuedRef.current > 0 && token) {
        const batch = Math.min(queuedRef.current, CLICK_BATCH_MAX);
        try {
          const res = await postClick(token, batch);
          queuedRef.current -= batch;
          syncQueueState();
          applyClickResponse(res);
          const accepted = batch - res.rejected;
          if (accepted <= 0) break;
        } catch {
          break;
        }
      }
    } finally {
      flushingRef.current = false;
      if (queuedRef.current > 0 && token) {
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
        retryTimerRef.current = setTimeout(() => {
          void flush();
        }, 400);
      }
    }
  }, [applyClickResponse, syncQueueState, token]);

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

    const est = Math.max(
      1,
      Math.floor(
        estimateProfitPerTap(current.profile.level) * current.combo.mult,
      ),
    );
    setLastEarned(String(est));
    if (earnTimerRef.current) clearTimeout(earnTimerRef.current);
    earnTimerRef.current = setTimeout(() => setLastEarned(null), 600);

    void flush();
  }, [flush, syncQueueState, token]);

  useEffect(() => {
    return () => {
      if (punchTimerRef.current) clearTimeout(punchTimerRef.current);
      if (earnTimerRef.current) clearTimeout(earnTimerRef.current);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);

  const effectiveEnergy = me ? me.profile.energy - queueLen : 0;
  const canTap = effectiveEnergy >= 1;

  return {
    onTap,
    punch,
    lastEarned,
    canTap,
    queueLen,
    tired: !!me && me.profile.energy < 1 && queueLen === 0,
    tapSeq,
  };
}
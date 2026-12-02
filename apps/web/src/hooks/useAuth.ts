import { useCallback, useEffect, useState } from "react";
import type { MeResponse } from "@tapforge/shared";
import { fetchMe, loginMock, loginWithInitData } from "../api";

const TOKEN_KEY = "tapforge_token";

export function useAuth() {
  const [token, setToken] = useState<string | null>(
    () => localStorage.getItem(TOKEN_KEY),
  );
  const [me, setMe] = useState<MeResponse | null>(null);
  const [mode, setMode] = useState<"telegram" | "mock" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async (t: string) => {
    const fresh = await fetchMe(t);
    setMe(fresh);
    return fresh;
  }, []);

  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    tg?.ready();
    tg?.expand();

    const initData = tg?.initData ?? "";
    const inTelegram = initData.length > 0;
    let cancelled = false;

    (async () => {
      try {
        setError(null);
        let t = localStorage.getItem(TOKEN_KEY);

        let needsRefresh = true;

        if (inTelegram) {
          const auth = await loginWithInitData(initData);
          t = auth.token;
          localStorage.setItem(TOKEN_KEY, t);
          if (!cancelled) {
            setToken(t);
            setMe(auth.me);
            setMode("telegram");
          }
          needsRefresh = false;
        } else if (!t) {
          const auth = await loginMock();
          t = auth.token;
          localStorage.setItem(TOKEN_KEY, t);
          if (!cancelled) {
            setToken(t);
            setMe(auth.me);
            setMode("mock");
          }
          needsRefresh = false;
        } else if (!cancelled) {
          setToken(t);
          setMode("mock");
        }

        if (cancelled || !t) return;
        if (needsRefresh) {
          await refreshMe(t);
        } else {
          void refreshMe(t).catch(() => {});
        }
      } catch (e) {
        if (!cancelled) {
          localStorage.removeItem(TOKEN_KEY);
          setToken(null);
          setMe(null);
          const msg = e instanceof Error ? e.message : "auth_error";
          setError(msg.includes("_401") ? "session_expired" : msg);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [refreshMe]);

  return { token, me, setMe, mode, error, loading, refreshMe };
}

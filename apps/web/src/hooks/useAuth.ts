import { useCallback, useEffect, useState } from "react";
import type { MeResponse } from "@tapforge/shared";
import { fetchMe, loginMock } from "../api";
import {
  TOKEN_KEY,
  hasTelegramWebAppShell,
  loginFromTelegramInitData,
  persistSession,
  syncTelegramIdFromMe,
} from "../authSession";
import { readTelegramInitData } from "../telegram";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      window.setTimeout(() => reject(new Error("request_timeout")), ms);
    }),
  ]);
}

function clearTelegramStubSession(): void {
  try {
    sessionStorage.removeItem("initParams");
  } catch {
    /* ignore */
  }
}

async function shouldUseTelegramLogin(): Promise<boolean> {
  const initData = await readTelegramInitData();
  return initData.length > 0;
}

function isRecoverableWithMock(msg: string): boolean {
  return (
    msg === "telegram_init_data_missing" ||
    msg.includes("invalid_init_data") ||
    msg === "request_timeout" ||
    msg === "session_stale" ||
    msg === "session_expired" ||
    msg.includes("invalid_token") ||
    msg.includes("unauthorized") ||
    msg.includes("_401") ||
    msg.includes("bot_token_invalid") ||
    msg.includes("bot_not_configured") ||
    msg.includes("_503") ||
    msg === "mock_disabled"
  );
}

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
    syncTelegramIdFromMe(fresh);
    setMe(fresh);
    return fresh;
  }, []);

  const loginMockDev = useCallback(async () => {
    clearTelegramStubSession();
    localStorage.removeItem(TOKEN_KEY);
    const auth = await loginMock();
    persistSession(auth.token, auth.me);
    setToken(auth.token);
    setMe(auth.me);
    setMode("mock");
    setError(null);
    return auth;
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setError(null);
        const telegramLogin = await shouldUseTelegramLogin();
        let t: string | null = null;

        if (telegramLogin) {
          const auth = await withTimeout(loginFromTelegramInitData(), 20_000);
          t = auth.token;
          if (!cancelled) {
            setToken(t);
            setMe(auth.me);
            setMode("telegram");
          }
          try {
            await refreshMe(t);
          } catch {
            /* остаёмся на auth.me */
          }
          return;
        }

        t = localStorage.getItem(TOKEN_KEY);
        if (!t) {
          const auth = await loginMock();
          t = auth.token;
          persistSession(t, auth.me);
          if (!cancelled) {
            setToken(t);
            setMe(auth.me);
            setMode("mock");
          }
          return;
        }

        if (!cancelled) {
          setToken(t);
          setMode("mock");
        }
        await refreshMe(t);
      } catch (e) {
        if (cancelled) return;
        const msg = e instanceof Error ? e.message : "auth_error";

        const telegramShell = hasTelegramWebAppShell();

        if (
          telegramShell &&
          (msg.includes("invalid_init_data") ||
            msg.includes("session_stale") ||
            msg.includes("invalid_token") ||
            msg.includes("_401"))
        ) {
          try {
            localStorage.removeItem(TOKEN_KEY);
            const auth = await withTimeout(loginFromTelegramInitData(), 20_000);
            if (!cancelled) {
              setToken(auth.token);
              setMe(auth.me);
              setMode("telegram");
              setError(null);
            }
            return;
          } catch {
            /* fall through */
          }
        }

        if (import.meta.env.DEV && isRecoverableWithMock(msg)) {
          try {
            await loginMockDev();
            return;
          } catch {
            /* fall through */
          }
        }

        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setMe(null);
        if (msg === "telegram_init_data_missing") {
          setError(telegramShell ? "bot_token_invalid" : "open_from_telegram");
        } else if (msg.includes("invalid_init_data")) {
          setError("bot_token_invalid");
        } else if (msg.includes("_401") || msg === "session_stale") {
          setError("session_expired");
        } else if (msg === "request_timeout") {
          setError("request_timeout");
        } else if (msg === "mock_disabled") {
          setError("mock_disabled");
        } else {
          setError(msg);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loginMockDev, refreshMe]);

  const reloginTelegram = useCallback(async () => {
    const auth = await loginFromTelegramInitData();
    setToken(auth.token);
    setMe(auth.me);
    setMode("telegram");
    return auth.token;
  }, []);

  const applyToken = useCallback((t: string) => {
    localStorage.setItem(TOKEN_KEY, t);
    setToken(t);
  }, []);

  return {
    token,
    me,
    setMe,
    mode,
    error,
    loading,
    refreshMe,
    reloginTelegram,
    applyToken,
    loginMockDev,
  };
}
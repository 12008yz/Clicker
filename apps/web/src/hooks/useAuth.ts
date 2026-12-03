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
import { getTelegramWebApp, isTelegramMiniApp } from "../telegram";

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      window.setTimeout(() => reject(new Error("request_timeout")), ms);
    }),
  ]);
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

  useEffect(() => {
    const tg = getTelegramWebApp();
    tg?.ready();
    tg?.expand();

    // Только реальный Mini App (initData/user), не скрипт telegram-web-app.js в обычном браузере.
    const telegramEnv = isTelegramMiniApp() || hasTelegramWebAppShell();
    let cancelled = false;

    (async () => {
      try {
        setError(null);
        let t: string | null = null;

        if (telegramEnv) {
          const auth = await withTimeout(loginFromTelegramInitData(), 20_000);
          t = auth.token;
          if (!cancelled) {
            setToken(t);
            setMe(auth.me);
            setMode("telegram");
            setLoading(false);
          }
          // Токен уже от /auth/telegram — refresh подтягивает логин дня в топ.
          void refreshMe(t).catch(() => {});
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

        if (
          telegramEnv &&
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

        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setMe(null);
        if (msg === "telegram_init_data_missing") {
          setError(
            telegramEnv
              ? "bot_token_invalid"
              : "open_from_telegram",
          );
        } else if (msg.includes("invalid_init_data")) {
          setError("bot_token_invalid");
        } else if (msg.includes("_401") || msg === "session_stale") {
          setError("session_expired");
        } else if (msg === "request_timeout") {
          setError("request_timeout");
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
  }, [refreshMe]);

  const reloginTelegram = useCallback(async () => {
    const auth = await loginFromTelegramInitData();
    setToken(auth.token);
    setMe(auth.me);
    setMode("telegram");
    return auth.token;
  }, []);

  return { token, me, setMe, mode, error, loading, refreshMe, reloginTelegram };
}
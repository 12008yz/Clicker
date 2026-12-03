import { useCallback, useEffect, useState } from "react";
import type { MeResponse } from "@tapforge/shared";
import { fetchMe, loginMock, loginWithInitData } from "../api";
import {
  getTelegramWebApp,
  isTelegramMiniApp,
  readTelegramInitData,
} from "../telegram";

const TOKEN_KEY = "tapforge_token";
const TELEGRAM_ID_KEY = "tapforge_telegram_id";

function persistSession(token: string, me: MeResponse) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(TELEGRAM_ID_KEY, me.user.telegramId);
}

async function loginFromTelegramInitData(): Promise<{
  token: string;
  me: MeResponse;
}> {
  const initData = await readTelegramInitData();
  if (!initData) {
    throw new Error("telegram_init_data_missing");
  }
  const auth = await loginWithInitData(initData);
  persistSession(auth.token, auth.me);
  return auth;
}

function sessionLooksStale(me: MeResponse): boolean {
  const stored = localStorage.getItem(TELEGRAM_ID_KEY);
  return Boolean(stored && stored !== me.user.telegramId);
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
    if (sessionLooksStale(fresh)) {
      throw new Error("session_stale");
    }
    setMe(fresh);
    return fresh;
  }, []);

  useEffect(() => {
    const tg = getTelegramWebApp();
    tg?.ready();
    tg?.expand();

    const telegramEnv = isTelegramMiniApp();
    let cancelled = false;

    (async () => {
      try {
        setError(null);
        let t: string | null = null;

        if (telegramEnv) {
          const auth = await loginFromTelegramInitData();
          t = auth.token;
          if (!cancelled) {
            setToken(t);
            setMe(auth.me);
            setMode("telegram");
            setLoading(false);
          }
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
          (msg === "session_stale" ||
            msg.includes("session_stale") ||
            msg.includes("invalid_token") ||
            msg.includes("_401"))
        ) {
          try {
            localStorage.removeItem(TOKEN_KEY);
            const auth = await loginFromTelegramInitData();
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
        localStorage.removeItem(TELEGRAM_ID_KEY);
        setToken(null);
        setMe(null);
        if (msg === "telegram_init_data_missing") {
          setError("open_from_telegram");
        } else if (msg.includes("_401") || msg === "session_stale") {
          setError("session_expired");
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

  return { token, me, setMe, mode, error, loading, refreshMe };
}
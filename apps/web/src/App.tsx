import { useEffect, useState } from "react";
import type { MeResponse } from "@tapforge/shared";
import { APP_NAME } from "@tapforge/shared";
import { fetchMe, loginMock, loginWithInitData } from "./api";
import "./App.css";

declare global {
  interface Window {
    Telegram?: {
      WebApp: {
        ready: () => void;
        expand: () => void;
        initData: string;
        platform?: string;
      };
    };
  }
}

export function App() {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [mode, setMode] = useState<"telegram" | "mock" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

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
        const auth = inTelegram
          ? await loginWithInitData(initData)
          : await loginMock();
        if (cancelled) return;
        setMode(inTelegram ? "telegram" : "mock");
        setMe(auth.me);
        const fresh = await fetchMe(auth.token);
        if (cancelled) return;
        setMe(fresh);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "unknown_error");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="app">
      <header>
        <h1>{APP_NAME}</h1>
        <p className="subtitle">Phase 0 — вход и профиль</p>
      </header>

      {loading && <p className="muted">Подключаемся…</p>}
      {error && <p className="error">{error}</p>}

      {me && (
        <section className="card">
          <h2>Профиль</h2>
          <dl>
            <dt>Telegram ID</dt>
            <dd>{me.user.telegramId}</dd>
            <dt>Имя</dt>
            <dd>{me.user.firstName ?? "—"}</dd>
            <dt>Username</dt>
            <dd>{me.user.username ? `@${me.user.username}` : "—"}</dd>
            <dt>Уровень</dt>
            <dd>{me.profile.level}</dd>
            <dt>Монеты</dt>
            <dd>{me.profile.coins}</dd>
          </dl>
          <p className="muted small">
            {mode === "telegram"
              ? "Режим: Telegram Mini App"
              : "Режим: браузер (mock auth)"}
          </p>
        </section>
      )}
    </div>
  );
}

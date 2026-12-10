import type { MeResponse } from "@tapforge/shared";
import { fetchMe, postSync } from "../api";
import {
  hasTelegramWebAppShell,
  loginFromTelegramInitData,
  persistSession,
} from "../authSession";

function isAuthFailure(msg: string): boolean {
  return (
    msg === "session_stale" ||
    msg === "invalid_token" ||
    msg === "unauthorized" ||
    msg.includes("_401")
  );
}

/** После оплаты WebView иногда перезагружается — даём initData и тихий re-login. */
/** Возвращает актуальный JWT (может отличаться после re-login). */
export async function refreshMeAfterStarsPurchase(
  token: string,
  apply: (me: MeResponse) => void,
): Promise<string> {
  try {
    await postSync(token).catch(() => undefined);
    const fresh = await fetchMe(token);
    apply(fresh);
    return token;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (!hasTelegramWebAppShell() || !isAuthFailure(msg)) {
      throw e;
    }
  }

  const auth = await loginFromTelegramInitData();
  persistSession(auth.token, auth.me);
  apply(auth.me);
  try {
    await postSync(auth.token).catch(() => undefined);
    const fresh = await fetchMe(auth.token);
    apply(fresh);
  } catch {
    /* auth.me достаточно */
  }
  return auth.token;
}
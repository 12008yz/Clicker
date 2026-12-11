import type {
  ChestClaimResponse,
  ClickResponse,
  MeResponse,
  QuestClaimResponse,
  QuestsTodayResponse,
  ShopInvoiceResponse,
  ShopItem,
  SyncResponse,
  LeaderboardWeekResponse,
  LeaderboardPrizeOpenResponse,
  CosmeticItem,
  ReferralLinkResponse,
  ReferralMeResponse,
  ReferralCaseOpenResponse,
  ShareInvitePreparedResponse,
  ClanMeResponse,
  ClanLeaderboardResponse,
  SeasonClaimTierResponse,
  SeasonCurrentResponse,
  ExchangeCoinsForDiamondsResponse,
  LegalDoc,
  LegalDocId,
  PublicPlayerProfile,
} from "@tapforge/shared";

/** API на корне домена (/exchange/…), не под /tapforge/ (там статика → POST даёт 405). */
function normalizeProdApiBase(configured: string): string {
  if (!configured) return "";
  if (!/^https?:\/\//i.test(configured)) return "";
  try {
    const u = new URL(configured);
    if (/\/tapforge(\/|$)/i.test(u.pathname)) {
      u.pathname = u.pathname.replace(/\/tapforge\/?$/i, "");
    }
    if (u.pathname === "/" || u.pathname === "") return u.origin;
    // Любой иной path в VITE_API_URL — только origin (эндпоинты отдельными path в fetch)
    return u.origin;
  } catch {
    return configured.replace(/\/tapforge\/?$/i, "").replace(/\/$/, "");
  }
}

// Прод на том же домене: пустой URL → запросы на /auth, /game… (важно для Mini App на телефоне)
function resolveApiBase(): string {
  const raw = import.meta.env.VITE_API_URL;
  const configured =
    raw === undefined || raw === null
      ? ""
      : String(raw).trim().replace(/\/$/, "");

  if (!import.meta.env.DEV) {
    return normalizeProdApiBase(configured);
  }

  if (!configured) return "";

  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(configured)) {
    return configured;
  }

  // В .env остался прод-домен — vite dev идёт через proxy, не в novayaglava.space
  return "";
}

const API_URL = resolveApiBase();

function requestUrl(path: string): string {
  const url = `${API_URL}${path}`;
  if (
    !import.meta.env.DEV &&
    /\/tapforge\/(auth|me|game|shop|exchange|loot|slot|quests)\b/i.test(url)
  ) {
    console.error(
      "[tapforge] Неверный VITE_API_URL: запрос уходит в /tapforge/. Исправь .env и пересобери.",
      url,
    );
  }
  return url;
}

export type AuthResult = {
  token: string;
  me: MeResponse;
};

async function api<T>(
  path: string,
  opts: RequestInit & { token?: string; timeoutMs?: number } = {},
): Promise<T> {
  const headers: Record<string, string> = {
    ...(opts.headers as Record<string, string>),
  };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;

  let body = opts.body;
  if (body === undefined && opts.method === "POST") {
    body = JSON.stringify({});
  }
  if (body !== undefined && !headers["Content-Type"] && !headers["content-type"]) {
    headers["Content-Type"] = "application/json";
  }

  const timeoutMs = opts.timeoutMs ?? 12_000;
  const timeoutCtrl = new AbortController();
  const timeoutId = setTimeout(() => timeoutCtrl.abort(), timeoutMs);
  const { timeoutMs: _t, token: _token, ...fetchOpts } = opts;

  let res: Response;
  try {
    res = await fetch(requestUrl(path), {
      ...fetchOpts,
      headers,
      body,
      signal: fetchOpts.signal ?? timeoutCtrl.signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") {
      throw new Error("request_timeout");
    }
    throw e;
  } finally {
    clearTimeout(timeoutId);
  }
  if (!res.ok) {
    let detail = `${path}_${res.status}`;
    let body: { message?: string; error?: string } | null = null;
    try {
      body = (await res.json()) as { message?: string; error?: string };
      if (body.message) detail = body.message;
      else if (body.error) detail = body.error;
    } catch {
      /* not JSON */
    }

    const authErr =
      body?.error === "session_stale" ||
      body?.error === "invalid_token" ||
      detail === "session_stale" ||
      detail === "invalid_token";

    if (
      res.status === 401 &&
      authErr &&
      opts.token &&
      path !== "/auth/telegram" &&
      !headers["x-auth-retry"]
    ) {
      try {
        const { hasTelegramWebAppShell, loginFromTelegramInitData } =
          await import("./authSession.js");
        if (hasTelegramWebAppShell()) {
          const auth = await loginFromTelegramInitData();
          return api<T>(path, {
            ...opts,
            token: auth.token,
            headers: {
              ...headers,
              "x-auth-retry": "1",
            },
          });
        }
      } catch {
        /* fall through */
      }
    }

    if (res.status === 405) {
      throw new Error("api_method_not_allowed");
    }
    throw new Error(detail);
  }
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("text/html")) {
    throw new Error("api_bad_response");
  }
  return res.json() as Promise<T>;
}

export async function loginWithInitData(initData: string): Promise<AuthResult> {
  return api<AuthResult>("/auth/telegram", {
    method: "POST",
    body: JSON.stringify({ initData }),
  });
}

export async function loginMock(): Promise<AuthResult> {
  return api<AuthResult>("/auth/telegram", {
    method: "POST",
    body: JSON.stringify({ mock: true }),
  });
}

export async function fetchMe(token: string): Promise<MeResponse> {
  return api<MeResponse>("/me", { token });
}

export async function postClick(token: string, count = 1): Promise<ClickResponse> {
  return api<ClickResponse>("/game/click", {
    method: "POST",
    token,
    body: JSON.stringify({ count }),
  });
}

export async function fetchOnlinePlayers(): Promise<
  import("@tapforge/shared").OnlinePlayersResponse
> {
  return api("/game/online");
}

export async function postSync(token: string): Promise<SyncResponse> {
  return api<SyncResponse>("/game/sync", {
    method: "POST",
    token,
    body: JSON.stringify({}),
  });
}

export async function fetchShop(): Promise<ShopItem[]> {
  return api<ShopItem[]>("/shop");
}

export async function fetchQuestsToday(
  token: string,
): Promise<QuestsTodayResponse> {
  return api<QuestsTodayResponse>("/quests/today", { token });
}

export async function claimQuest(
  token: string,
  templateId: string,
): Promise<QuestClaimResponse> {
  return api<QuestClaimResponse>(`/quests/claim/${templateId}`, {
    method: "POST",
    token,
    body: JSON.stringify({}),
  });
}

export async function createInvoice(
  token: string,
  sku: string,
): Promise<ShopInvoiceResponse> {
  return api<ShopInvoiceResponse>("/shop/invoice", {
    method: "POST",
    token,
    body: JSON.stringify({ sku }),
  });
}

export async function fetchLeaderboardWeek(
  token: string,
): Promise<LeaderboardWeekResponse> {
  return api<LeaderboardWeekResponse>("/leaderboard/week", { token });
}

export async function fetchLeaderboard(
  token: string,
  period: import("@tapforge/shared").LeaderboardPeriod,
): Promise<LeaderboardWeekResponse> {
  const params = new URLSearchParams({ period });
  return api<LeaderboardWeekResponse>(`/leaderboard?${params}`, { token });
}

export async function openLeaderboardPrize(
  token: string,
  weekStart: string,
): Promise<LeaderboardPrizeOpenResponse> {
  return api<LeaderboardPrizeOpenResponse>("/leaderboard/prize/open", {
    method: "POST",
    token,
    body: JSON.stringify({ weekStart }),
  });
}

export async function fetchPublicPlayer(
  token: string,
  userId: string,
): Promise<PublicPlayerProfile> {
  return api<PublicPlayerProfile>(`/players/${encodeURIComponent(userId)}`, {
    token,
  });
}

export async function fetchCosmetics(token: string): Promise<CosmeticItem[]> {
  return api<CosmeticItem[]>("/cosmetics", { token });
}

export async function patchCosmeticEquipped(
  token: string,
  cosmeticId: string,
  equipped: boolean,
): Promise<MeResponse> {
  return api<MeResponse>("/me/cosmetics", {
    method: "PATCH",
    token,
    body: JSON.stringify({ cosmeticId, equipped }),
  });
}

export async function fetchReferralLink(token: string): Promise<ReferralLinkResponse> {
  return api<ReferralLinkResponse>("/referral/link", { token });
}

export async function fetchReferralMe(token: string): Promise<ReferralMeResponse> {
  return api<ReferralMeResponse>("/referral/me", { token });
}

export async function openReferralCase(
  token: string,
  referralId: string,
): Promise<ReferralCaseOpenResponse> {
  return api<ReferralCaseOpenResponse>("/referral/case/open", {
    method: "POST",
    token,
    body: JSON.stringify({ referralId }),
  });
}

export async function fetchShareInvitePrepared(
  token: string,
): Promise<ShareInvitePreparedResponse> {
  return api<ShareInvitePreparedResponse>("/share/invite-prepared", {
    method: "POST",
    token,
    body: JSON.stringify({}),
  });
}

export async function fetchClanMe(token: string): Promise<ClanMeResponse> {
  return api<ClanMeResponse>("/clan/me", { token });
}

export async function joinClan(
  token: string,
  code: string,
): Promise<ClanMeResponse> {
  return api<ClanMeResponse>("/clan/join", {
    method: "POST",
    token,
    body: JSON.stringify({ code }),
  });
}

export async function leaveClan(token: string): Promise<ClanMeResponse> {
  return api<ClanMeResponse>("/clan/leave", {
    method: "POST",
    token,
    body: JSON.stringify({}),
  });
}

export async function fetchClanLeaderboard(
  token: string,
): Promise<ClanLeaderboardResponse> {
  return api<ClanLeaderboardResponse>("/leaderboard/clan", { token });
}

export async function claimChest(
  token: string,
): Promise<ChestClaimResponse> {
  return api<ChestClaimResponse>("/game/chest/claim", {
    method: "POST",
    token,
    body: JSON.stringify({}),
  });
}

export async function fetchLegalDoc(doc: LegalDocId): Promise<LegalDoc> {
  return api<LegalDoc>(`/legal/${doc}`);
}

export async function fetchSeasonCurrent(
  token: string,
): Promise<SeasonCurrentResponse> {
  return api<SeasonCurrentResponse>("/season/current", { token });
}

export async function claimSeasonTier(
  token: string,
  tier: number,
  track: "free" | "premium",
): Promise<SeasonClaimTierResponse> {
  return api<SeasonClaimTierResponse>("/season/claim-tier", {
    method: "POST",
    token,
    body: JSON.stringify({ tier, track }),
  });
}

export type ExchangeInfoResponse = {
  coinsPerDiamond: number;
  maxDiamondsPerRequest: number;
  weeklyMintCap: number;
};

export async function fetchExchangeInfo(): Promise<ExchangeInfoResponse> {
  return api<ExchangeInfoResponse>("/exchange/info");
}

export async function fetchExchangeLimits(
  token: string,
): Promise<import("@tapforge/shared").ExchangeLimitsResponse> {
  return api("/exchange/limits", { token });
}

export async function fetchLootStatus(
  token: string,
): Promise<import("@tapforge/shared").LootStatusResponse> {
  return api("/loot/status", { token });
}

export async function fetchLootWins(
  token: string,
): Promise<import("@tapforge/shared").LootWinsResponse> {
  return api("/loot/wins", { token });
}

export async function spinLootWheel(
  token: string,
): Promise<import("@tapforge/shared").LootSpinResponse> {
  return api("/loot/spin-wheel", {
    method: "POST",
    token,
    body: JSON.stringify({}),
  });
}

export async function spinSlot(
  token: string,
): Promise<import("@tapforge/shared").SlotSpinResponse> {
  return api("/slot/spin", {
    method: "POST",
    token,
    body: JSON.stringify({}),
  });
}

export async function openLootCase(
  token: string,
  caseId: "welcome" | "standard",
): Promise<import("@tapforge/shared").LootOpenCaseResponse> {
  return api("/loot/open-case", {
    method: "POST",
    token,
    body: JSON.stringify({ caseId }),
  });
}

export async function exchangeCoinsForDiamonds(
  token: string,
  count: number,
): Promise<ExchangeCoinsForDiamondsResponse> {
  return api<ExchangeCoinsForDiamondsResponse>(
    "/exchange/coins-for-diamonds",
    {
      method: "POST",
      token,
      body: JSON.stringify({ count }),
    },
  );
}

export type AdminMessagingStats = {
  totalUsers: number;
  activeUsers: number;
  webAppUrl: string;
  botConfigured: boolean;
  /** Нет поля — старый API до deploy probe. */
  botApiReachable?: boolean;
  botApiError?: string | null;
  telegramProxyConfigured?: boolean;
  botUsername?: string | null;
  broadcastCardUrl: string | null;
};

export type AdminMessageButton = {
  text: string;
  url?: string;
  webAppUrl?: string;
};

export type AdminMessageButtonRow = AdminMessageButton[];

export type AdminMessagingSendResult = {
  dryRun: boolean;
  audience: number;
  sent: number;
  failed: number;
  failures: { telegramId: string; error: string }[];
  queued?: boolean;
};

export async function fetchAdminVoucherQueue(
  token: string,
): Promise<import("@tapforge/shared").AdminVoucherQueueResponse> {
  return api("/me/admin/voucher-queue", { token });
}

export async function fulfillAdminVoucher(
  token: string,
  winId: string,
): Promise<import("@tapforge/shared").AdminVoucherFulfillResponse> {
  return api(`/me/admin/voucher-queue/${encodeURIComponent(winId)}/fulfill`, {
    token,
    method: "POST",
  });
}

export async function fetchAdminMessagingStats(
  token: string,
): Promise<AdminMessagingStats> {
  return api<AdminMessagingStats>("/me/admin/messaging/stats", { token });
}

export type AdminStatsPeriod = "today" | "7d" | "30d";

export type AdminDashboardStats = {
  period: AdminStatsPeriod;
  periodTitle: string;
  timezone: string;
  generatedAt: string;
  players: {
    total: number;
    notBanned: number;
    newInPeriod: number;
    newPreviousPeriod: number;
    loggedInToday: number;
    clickedInPeriod: number;
    clickedPreviousPeriod: number;
  };
  activity: {
    clicksInPeriod: number;
    clicksPreviousPeriod: number;
    questsClaimedInPeriod: number;
    chartDays: {
      date: string;
      label: string;
      players: number;
      clicks: number;
    }[];
  };
  money: {
    completedPurchases: number;
    starsTotal: number;
    completedPreviousPeriod: number;
    starsPreviousPeriod: number;
    pendingPurchases: number;
    topSkus: {
      sku: string;
      title: string;
      count: number;
      stars: number;
    }[];
  };
  social: {
    referralsInPeriod: number;
    referralsRewardedInPeriod: number;
    clansTotal: number;
    playersInClans: number;
  };
  loot: {
    winsInPeriod: number;
    vouchersPending: number;
    bySource: { source: string; count: number }[];
  };
  week: {
    weekStart: string;
    weekEnd: string;
    playersWithActivity: number;
  };
  season: { title: string; premiumBuyers: number } | null;
  moderation: {
    banned: number;
    fraudFlagged: number;
    comboAnomalies: number;
  };
};

export async function fetchAdminDashboardStats(
  token: string,
  period: AdminStatsPeriod = "7d",
): Promise<AdminDashboardStats> {
  const q = new URLSearchParams({ period });
  return api<AdminDashboardStats>(`/me/admin/stats?${q}`, { token });
}

export async function fetchAdminMessagingLookup(
  token: string,
  q: { userId?: string; telegramId?: string; username?: string },
): Promise<{
  id: string;
  telegramId: string;
  username: string | null;
  firstName: string | null;
  bannedAt: string | null;
}> {
  const params = new URLSearchParams();
  if (q.userId) params.set("userId", q.userId);
  if (q.telegramId) params.set("telegramId", q.telegramId);
  if (q.username) params.set("username", q.username);
  return api(`/me/admin/messaging/users/lookup?${params}`, { token });
}

export async function sendAdminBroadcast(
  token: string,
  body: {
    text: string;
    parseMode: "HTML" | "None";
    buttonRows?: AdminMessageButtonRow[];
    target: "all" | "user";
    userId?: string;
    telegramId?: string;
    dryRun: boolean;
    disableWebPagePreview?: boolean;
    photoUrl?: string;
  },
): Promise<AdminMessagingSendResult> {
  return api<AdminMessagingSendResult>("/me/admin/messaging/send", {
    method: "POST",
    token,
    timeoutMs: 90_000,
    body: JSON.stringify(body),
  });
}

export async function sendAdminPlayerContact(
  token: string,
  body: { userId?: string; telegramId?: string },
): Promise<{ sent: true }> {
  return api<{ sent: true }>("/me/admin/messaging/player-contact", {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function uploadAdminBroadcastImage(
  token: string,
  dataUrl: string,
): Promise<{ url: string; filename: string }> {
  return api("/me/admin/messaging/upload", {
    method: "POST",
    token,
    timeoutMs: 60_000,
    body: JSON.stringify({ dataUrl }),
  });
}
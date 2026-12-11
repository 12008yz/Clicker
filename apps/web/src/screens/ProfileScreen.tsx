import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ChestClaimResponse,
  ClanMeResponse,
  CosmeticItem,
  LootReward,
  MeResponse,
  ReferralLinkResponse,
  ReferralMeResponse,
} from "@tapforge/shared";
import {
  buildCaseRouletteSequence,
  LEGAL_DOC_IDS,
  LEGAL_DOC_LABELS,
  LOOT_CASE_STANDARD_ID,
  rankForLevel,
  streakFireTier,
  type LegalDocId,
} from "@tapforge/shared";
import {
  claimChest,
  fetchClanMe,
  fetchCosmetics,
  fetchMe,
  fetchReferralLink,
  fetchReferralMe,
  fetchShareInvitePrepared,
  joinClan,
  leaveClan,
  patchCosmeticEquipped,
} from "../api";
import { ProfileAvatar } from "../components/profile/ProfileAvatar";
import { cosmeticFrameAssetUrl, cosmeticPreviewAssetUrl } from "../lib/cosmeticFrames";
import { ProfileMenuRow } from "../components/profile/ProfileMenuRow";
import { ProfileMenuSection } from "../components/profile/ProfileMenuSection";
import {
  BookIcon,
  ChestIcon,
  FriendsIcon,
  InfoIcon,
  MegaphoneIcon,
  ShareIcon,
  ShieldIcon,
  SparklesIcon,
  StatsIcon,
} from "../components/profile/ProfileIcons";
const AdminBroadcastPanel = lazy(() =>
  import("../components/profile/AdminBroadcastPanel").then((m) => ({
    default: m.AdminBroadcastPanel,
  })),
);
const AdminStatsPanel = lazy(() =>
  import("../components/profile/AdminStatsPanel").then((m) => ({
    default: m.AdminStatsPanel,
  })),
);
const AdminVoucherQueuePanel = lazy(() =>
  import("../components/profile/AdminVoucherQueuePanel").then((m) => ({
    default: m.AdminVoucherQueuePanel,
  })),
);
import { ProfileInvitePanel } from "../components/profile/ProfileInvitePanel";
import { ReferralCaseFlow } from "../components/ReferralCaseFlow";
import { ProfileSheet } from "../components/profile/ProfileSheet";
import { WeeklyChestPanel } from "../components/profile/WeeklyChestPanel";
import { CoinIcon } from "../components/CoinIcon";
import { CaseOpenRoulette } from "../components/CaseOpenRoulette";
import { LootPrizeReveal } from "../components/LootPrizeReveal";
import { rankLabel } from "../lib/rankLabel";
import { stopAllSfx } from "../lib/sfx";
import { resolveMyPhotoUrl } from "../lib/userPhoto";
import "./ProfileScreen.css";

function formatChestClicks(n: number): string {
  return n.toLocaleString("ru-RU");
}

type Props = {
  token: string;
  me: MeResponse;
  onMe: (me: MeResponse) => void;
  active?: boolean;
};

type SheetId =
  | "invite"
  | "clan"
  | "chest"
  | "cosmetics"
  | "about"
  | "broadcast"
  | "voucher-queue"
  | "stats"
  | null;

export function ProfileScreen({ token, me, onMe, active = true }: Props) {
  const [catalog, setCatalog] = useState<CosmeticItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [chestBusy, setChestBusy] = useState(false);
  const [chestShake, setChestShake] = useState(false);
  const [chestError, setChestError] = useState<string | null>(null);
  const [chestRoulette, setChestRoulette] = useState<{
    items: LootReward[];
    winIndex: number;
  } | null>(null);
  const [chestPrizeReveal, setChestPrizeReveal] = useState<LootReward | null>(
    null,
  );
  const pendingChestRef = useRef<ChestClaimResponse | null>(null);
  const [referral, setReferral] = useState<ReferralLinkResponse | null>(null);
  const [referralMe, setReferralMe] = useState<ReferralMeResponse | null>(
    null,
  );
  const [copyHint, setCopyHint] = useState<string | null>(null);
  const [clanCopyHint, setClanCopyHint] = useState<string | null>(null);
  const [clan, setClan] = useState<ClanMeResponse | null>(null);
  const [clanCode, setClanCode] = useState("");
  const [clanBusy, setClanBusy] = useState(false);
  const [clanError, setClanError] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetId>(null);
  const profileLoadedRef = useRef(false);

  const load = useCallback(async () => {
    try {
      const [list, ref, clanMe] = await Promise.all([
        fetchCosmetics(token),
        fetchReferralLink(token),
        fetchClanMe(token),
      ]);
      setCatalog(list);
      setReferral(ref);
      setClan(clanMe);
    } finally {
      setLoading(false);
    }
    try {
      setReferralMe(await fetchReferralMe(token));
    } catch {
      setReferralMe(null);
    }
  }, [token]);

  const refreshReferralMe = useCallback(async () => {
    try {
      setReferralMe(await fetchReferralMe(token));
    } catch {
      setReferralMe(null);
    }
  }, [token]);

  useEffect(() => {
    if (!active || profileLoadedRef.current) return;
    profileLoadedRef.current = true;
    void load();
  }, [active, load]);

  useEffect(() => {
    if (!active) return;
    void refreshReferralMe();
  }, [active, refreshReferralMe]);

  useEffect(() => {
    if (sheet === "invite") void refreshReferralMe();
  }, [sheet, refreshReferralMe]);

  const displayName = useMemo(
    () =>
      me.user.firstName?.trim() ||
      (me.user.username ? `@${me.user.username}` : "Игрок"),
    [me.user.firstName, me.user.username],
  );

  const photoUrl = useMemo(() => resolveMyPhotoUrl(me), [me]);

  const rank = rankForLevel(me.profile.level);
  const streakFire = streakFireTier(me.profile.streakDays);
  const titleCosmetic = me.equippedCosmetics.find((c) => c.kind === "title");
  const frameCosmetic = me.equippedCosmetics.find((c) => c.kind === "frame");
  const frameArt = frameCosmetic ? cosmeticFrameAssetUrl(frameCosmetic.id) : null;
  const equippedOwned = catalog.filter((c) => c.owned && c.equipped).length;
  const chest = me.chest;
  const chestPct =
    chest.target > 0
      ? Math.min(100, (chest.progress / chest.target) * 100)
      : 0;

  const coinsFmt = Number(me.profile.coins).toLocaleString("ru-RU");

  const chestHint = chest.claimed
    ? "Открыт на этой неделе"
    : chest.canClaim
      ? "Можно открыть!"
      : `${formatChestClicks(chest.progress)} / ${formatChestClicks(chest.target)}`;

  const clanHint = clan?.clan
    ? `${clan.clan.title} · ${clan.clan.memberCount} чел.`
    : "Вступи по коду";

  const cosmeticsHint = loading
    ? "Загрузка…"
    : equippedOwned > 0
      ? `${equippedOwned} надето`
      : "Рамки и титулы";

  const inviteHint =
    referralMe == null
      ? "Ссылка для друзей"
      : referralMe.invitedTotal > 0
        ? `${referralMe.invitedTotal} пригл.`
        : "Кейс + 0,2% с тапов";

  const frameCosmetics = useMemo(
    () => catalog.filter((c) => c.kind === "frame"),
    [catalog],
  );
  const titleCosmetics = useMemo(
    () => catalog.filter((c) => c.kind === "title"),
    [catalog],
  );
  const otherCosmetics = useMemo(
    () => catalog.filter((c) => c.kind !== "frame" && c.kind !== "title"),
    [catalog],
  );

  const onEquip = async (cosmeticId: string, equipped: boolean) => {
    setBusy(cosmeticId);
    try {
      const fresh = await patchCosmeticEquipped(token, cosmeticId, equipped);
      onMe(fresh);
      await load();
    } finally {
      setBusy(null);
    }
  };

  const finishChestOpen = useCallback(() => {
    const pending = pendingChestRef.current;
    setChestRoulette(null);
    setChestBusy(false);
    setChestShake(false);
    if (!pending) return;
    pendingChestRef.current = null;
    setChestPrizeReveal(pending.reward);
    onMe({
      ...me,
      profile: { ...me.profile, ...pending.profile },
      chest: {
        weekStart: pending.weekStart,
        progress: pending.progress,
        target: pending.target,
        claimed: pending.claimed,
        canClaim: pending.canClaim,
      },
    });
  }, [me, onMe]);

  const closeChestPrizeReveal = useCallback(() => {
    setChestPrizeReveal(null);
    void Promise.all([fetchMe(token), fetchCosmetics(token)]).then(
      ([fresh, list]) => {
        onMe(fresh);
        setCatalog(list);
      },
    );
  }, [onMe, token]);

  const onChest = async () => {
    if (chestBusy || chestRoulette) return;
    setChestBusy(true);
    setChestShake(true);
    setChestError(null);
    stopAllSfx();
    try {
      const res = await claimChest(token);
      pendingChestRef.current = res;
      onMe({
        ...me,
        profile: { ...me.profile, coins: res.profile.coins },
        chest: {
          weekStart: res.weekStart,
          progress: res.progress,
          target: res.target,
          claimed: res.claimed,
          canClaim: res.canClaim,
        },
      });
      const sequence = buildCaseRouletteSequence(
        LOOT_CASE_STANDARD_ID,
        res.reward,
        () => Math.random(),
      );
      setSheet(null);
      setChestRoulette(sequence);
    } catch {
      setChestError("Не удалось открыть сундук. Попробуй ещё раз.");
      setChestBusy(false);
      setChestShake(false);
    }
  };

  const openLegal = (kind: LegalDocId) => {
    setSheet(null);
    window.location.hash = `#legal/${kind}`;
  };

  const copyInviteLink = useCallback(async () => {
    if (!referral) return;
    const url = referral.botStartUrl ?? referral.webAppUrl;
    try {
      await navigator.clipboard.writeText(url);
      setCopyHint("Ссылка скопирована");
    } catch {
      setCopyHint("Не удалось скопировать — зажми ссылку вручную");
    }
    window.setTimeout(() => setCopyHint(null), 2800);
  }, [referral]);

  const copyClanCode = useCallback(async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setClanCopyHint("Код скопирован");
    } catch {
      setClanCopyHint("Не удалось скопировать");
    }
    window.setTimeout(() => setClanCopyHint(null), 2800);
  }, []);

  const shareInvite = async () => {
    const tg = window.Telegram?.WebApp;
    const canShare =
      typeof tg?.shareMessage === "function" &&
      (tg.isVersionAtLeast?.("8.0") ?? false);
    if (!canShare) {
      setShareError(
        "Обнови Telegram: шаринг карточки нужен клиент с Mini App 8.0+.",
      );
      return;
    }
    setShareBusy(true);
    setShareError(null);
    try {
      const prepared = await fetchShareInvitePrepared(token);
      tg.shareMessage!(prepared.preparedMessageId, (ok) => {
        if (!ok) setShareError("Не удалось отправить — попробуй ещё раз.");
      });
    } catch (e) {
      setShareError(
        e instanceof Error && e.message
          ? e.message
          : "Карточка недоступна. Нужны share-banner.jpg и share-banner-thumb.jpg в статике или URL в .env.",
      );
    } finally {
      setShareBusy(false);
    }
  };

  return (
    <>
      <div className="profile-page profile-page--casino">
        <p className="profile-page__eyebrow">VIP-зал</p>
        <h1 className="profile-page__title">Профиль</h1>

        <div
          className={[
            "profile-page__vip",
            frameCosmetic ? `profile-page__vip--frame-${frameCosmetic.id}` : "",
            streakFire > 0 ? `profile-page__vip--fire-${streakFire}` : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div className="profile-page__vip-glow" aria-hidden />
          <div
            className={[
              "profile-page__hero",
              frameArt ? "profile-page__hero--frame-art" : "",
              !frameArt && frameCosmetic
                ? `profile-page__hero--frame-${frameCosmetic.id}`
                : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <ProfileAvatar
              name={displayName}
              level={me.profile.level}
              photoUrl={photoUrl}
              frameId={frameCosmetic?.id}
            />
            <p className="profile-page__name">{displayName}</p>
            {titleCosmetic ? (
              <p className="profile-page__title-badge">{titleCosmetic.title}</p>
            ) : null}
            <p className="profile-page__rank">
              {rankLabel(rank.tier)} · ур. {me.profile.level}
            </p>
          </div>

          <div className="profile-page__stats">
            <div className="profile-page__stat">
              <span className="profile-page__stat-value profile-page__stat-value--coins">
                <CoinIcon size="sm" />
                {coinsFmt}
              </span>
              <span className="profile-page__stat-label">золото</span>
            </div>
            <div className="profile-page__stat">
              <span className="profile-page__stat-value">
                {me.profile.streakDays > 0 ? `🔥 ${me.profile.streakDays}` : "—"}
              </span>
              <span className="profile-page__stat-label">серия дней</span>
            </div>
          </div>
        </div>

        <div className="profile-page__main">
          <ProfileMenuSection title="Игра">
            <ProfileMenuRow
              icon={<ChestIcon />}
              label="Сундук недели"
              hint={chestHint}
              onClick={() => setSheet("chest")}
            />
            <ProfileMenuRow
              icon={<SparklesIcon />}
              label="Косметика"
              hint={cosmeticsHint}
              onClick={() => setSheet("cosmetics")}
            />
          </ProfileMenuSection>

          <ProfileMenuSection title="Друзья и клан">
            <ProfileMenuRow
              icon={<ShareIcon />}
              label="Пригласить друга"
              hint={inviteHint}
              onClick={() => {
                setShareError(null);
                setSheet("invite");
              }}
            />
            <ProfileMenuRow
              icon={<FriendsIcon />}
              label="Мой клан"
              hint={clanHint}
              onClick={() => {
                setClanError(null);
                setSheet("clan");
              }}
            />
          </ProfileMenuSection>

          {me.user.isAdmin ? (
            <ProfileMenuSection title="Админ">
              <ProfileMenuRow
                icon={<StatsIcon />}
                label="Статистика"
                hint="Цифры по игре"
                onClick={() => setSheet("stats")}
              />
              <ProfileMenuRow
                icon={<MegaphoneIcon />}
                label="Сообщение игрокам"
                hint="В личку от бота"
                onClick={() => setSheet("broadcast")}
              />
              <ProfileMenuRow
                icon={<SparklesIcon />}
                label="Очередь подарков"
                hint="Telegram ID для выплат"
                onClick={() => setSheet("voucher-queue")}
              />
              <p className="profile-page__admin-id muted small">
                Твой Telegram ID: <code>{me.user.telegramId}</code>
              </p>
            </ProfileMenuSection>
          ) : null}

          <ProfileMenuSection title="О приложении">
            <ProfileMenuRow
              icon={<InfoIcon />}
              label="Правила и монеты"
              hint="Без вывода, только игра"
              onClick={() => setSheet("about")}
            />
            {LEGAL_DOC_IDS.map((docId) => (
              <ProfileMenuRow
                key={docId}
                icon={docId === "privacy" ? <ShieldIcon /> : <BookIcon />}
                label={LEGAL_DOC_LABELS[docId]}
                onClick={() => openLegal(docId)}
              />
            ))}
          </ProfileMenuSection>
        </div>
      </div>

      <ProfileSheet
        open={sheet === "invite"}
        title="Пригласить друга"
        onClose={() => {
          setSheet(null);
          setCopyHint(null);
        }}
      >
        <ProfileInvitePanel
          link={referral}
          stats={referralMe}
          shareBusy={shareBusy}
          shareError={shareError}
          copyHint={copyHint}
          onShare={() => void shareInvite()}
          onCopyLink={() => void copyInviteLink()}
        />
      </ProfileSheet>

      <ProfileSheet
        open={sheet === "clan"}
        title="Мой клан"
        onClose={() => setSheet(null)}
      >
        <div className="profile-casino-pane">
        {clan?.clan ? (
          <>
            <p className="profile-casino-pane__lead">
              <strong>{clan.clan.title}</strong>
            </p>
            <div className="profile-clan-code-row">
              <p className="muted small">
                Код <strong>{clan.clan.code}</strong> · {clan.clan.memberCount}{" "}
                участников
              </p>
              <button
                type="button"
                className="btn-ghost profile-clan-code-row__copy"
                onClick={() => void copyClanCode(clan.clan!.code)}
              >
                Копировать
              </button>
            </div>
            {clanCopyHint ? (
              <p className="profile-invite__copy-hint small" role="status">
                {clanCopyHint}
              </p>
            ) : null}
            <button
              type="button"
              className="btn-ghost profile-sheet__cta"
              disabled={clanBusy}
              onClick={async () => {
                setClanBusy(true);
                setClanError(null);
                try {
                  setClan(await leaveClan(token));
                } catch {
                  setClanError("Не удалось выйти из клана");
                } finally {
                  setClanBusy(false);
                }
              }}
            >
              Выйти из клана
            </button>
          </>
        ) : (
          <>
            <p className="muted small">
              Попроси код у друзей в клане или вступи по ссылке из чата.
            </p>
            <div className="profile-join-row">
              <input
                value={clanCode}
                onChange={(e) => setClanCode(e.target.value)}
                placeholder="FORGE1"
              />
              <button
                type="button"
                className="btn-primary"
                disabled={clanBusy || clanCode.trim().length < 2}
                onClick={async () => {
                  setClanBusy(true);
                  setClanError(null);
                  try {
                    setClan(await joinClan(token, clanCode.trim()));
                    setClanCode("");
                  } catch {
                    setClanError("Неверный код или уже в другом клане");
                  } finally {
                    setClanBusy(false);
                  }
                }}
              >
                Вступить
              </button>
            </div>
          </>
        )}
        {clanError ? (
          <p className="error small" role="alert">
            {clanError}
          </p>
        ) : null}
        </div>
      </ProfileSheet>

      <ProfileSheet
        open={sheet === "chest"}
        title="Сундук недели"
        onClose={() => {
          setSheet(null);
          setChestError(null);
        }}
      >
        <WeeklyChestPanel
          progress={chest.progress}
          target={chest.target}
          progressPct={chestPct}
          canClaim={chest.canClaim}
          claimed={chest.claimed}
          busy={chestBusy}
          shaking={chestShake}
          error={chestError}
          formatClicks={formatChestClicks}
          onOpen={() => void onChest()}
        />
      </ProfileSheet>

      {chestRoulette ? (
        <CaseOpenRoulette
          items={chestRoulette.items}
          winIndex={chestRoulette.winIndex}
          onSettled={finishChestOpen}
        />
      ) : null}
      {chestPrizeReveal ? (
        <LootPrizeReveal
          reward={chestPrizeReveal}
          onClose={closeChestPrizeReveal}
        />
      ) : null}

      <ProfileSheet
        open={sheet === "cosmetics"}
        title="Косметика"
        onClose={() => setSheet(null)}
      >
        {loading ? (
          <p className="muted">Загрузка…</p>
        ) : catalog.length === 0 ? (
          <p className="muted small">Пока ничего нет — забирай награды в игре.</p>
        ) : (
          <div className="profile-cosmetics-groups">
            <CosmeticGroup
              title="Рамки"
              items={frameCosmetics}
              busy={busy}
              onEquip={onEquip}
            />
            <CosmeticGroup
              title="Титулы"
              items={titleCosmetics}
              busy={busy}
              onEquip={onEquip}
            />
            {otherCosmetics.length > 0 ? (
              <CosmeticGroup
                title="Другое"
                items={otherCosmetics}
                busy={busy}
                onEquip={onEquip}
              />
            ) : null}
          </div>
        )}
      </ProfileSheet>

      <ProfileSheet
        open={sheet === "stats"}
        title="Статистика"
        size="tall"
        onClose={() => setSheet(null)}
      >
        <Suspense fallback={<p className="muted small">Загрузка…</p>}>
          <AdminStatsPanel
            token={token}
            onOpenVoucherQueue={() => setSheet("voucher-queue")}
          />
        </Suspense>
      </ProfileSheet>

      <ProfileSheet
        open={sheet === "broadcast"}
        title="Сообщение игрокам"
        size="tall"
        onClose={() => setSheet(null)}
      >
        <Suspense fallback={<p className="muted small">Загрузка…</p>}>
          <AdminBroadcastPanel token={token} myTelegramId={me.user.telegramId} />
        </Suspense>
      </ProfileSheet>

      <ProfileSheet
        open={sheet === "voucher-queue"}
        title="Очередь подарков"
        size="tall"
        onClose={() => setSheet(null)}
      >
        <Suspense fallback={<p className="muted small">Загрузка…</p>}>
          <AdminVoucherQueuePanel token={token} />
        </Suspense>
      </ProfileSheet>

      <ProfileSheet
        open={sheet === "about"}
        title="Правила и монеты"
        onClose={() => setSheet(null)}
      >
        <div className="profile-casino-pane">
        <p className="small">
          TapForge — игра в Telegram Mini App. Золото не выводится и не
          является деньгами.
        </p>
        <p className="muted small">
          Покупки за Stars — только внутриигровые бусты. Призы из лавки оформляй
          в «Вывод» — доставим в Telegram, обычно быстрее, максимум 12 часов.
        </p>
        <div className="profile-sheet__legal-actions">
          {LEGAL_DOC_IDS.map((docId) => (
            <button
              key={docId}
              type="button"
              className="btn-ghost"
              onClick={() => openLegal(docId)}
            >
              {LEGAL_DOC_LABELS[docId]}
            </button>
          ))}
        </div>
        </div>
      </ProfileSheet>

      {active && referralMe?.pendingCase ? (
        <ReferralCaseFlow
          token={token}
          pending={referralMe.pendingCase}
          onConsumed={() => void refreshReferralMe()}
        />
      ) : null}
    </>
  );
}

function CosmeticGroup({
  title,
  items,
  busy,
  onEquip,
}: {
  title: string;
  items: CosmeticItem[];
  busy: string | null;
  onEquip: (id: string, equipped: boolean) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section className="profile-cosmetics-group">
      <h3 className="profile-cosmetics-group__title">{title}</h3>
      <ul className="profile-cosmetics">
        {items.map((c) => {
          const preview = cosmeticPreviewAssetUrl(c.id);
          return (
          <li key={c.id} className="profile-cosmetics__item">
            {preview ? (
              <img
                className="profile-cosmetics__thumb"
                src={preview}
                alt=""
                width={48}
                height={48}
                decoding="async"
              />
            ) : null}
            <div className="profile-cosmetics__copy">
              <strong>{c.title}</strong>
              <p className="muted small">{c.description}</p>
            </div>
            {c.owned ? (
              <button
                type="button"
                className={[
                  "profile-cosmetics__action",
                  c.equipped ? "profile-cosmetics__action--on" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                disabled={busy === c.id}
                onClick={() => void onEquip(c.id, !c.equipped)}
              >
                {c.equipped ? "Надето" : "Надеть"}
              </button>
            ) : (
              <span className="profile-cosmetics__locked muted small">
                Не получено
              </span>
            )}
          </li>
        );
        })}
      </ul>
    </section>
  );
}
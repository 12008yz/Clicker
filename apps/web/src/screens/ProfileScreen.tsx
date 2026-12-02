import { useCallback, useEffect, useState } from "react";
import type {
  ClanMeResponse,
  CosmeticItem,
  MeResponse,
  ReferralLinkResponse,
} from "@tapforge/shared";
import {
  claimChest,
  fetchClanMe,
  fetchCosmetics,
  fetchMe,
  fetchReferralLink,
  fetchShareInvitePrepared,
  joinClan,
  leaveClan,
  patchCosmeticEquipped,
} from "../api";
import "./ProfileScreen.css";

type Props = {
  token: string;
  me: MeResponse;
  active: boolean;
  onMe: (me: MeResponse) => void;
};

export function ProfileScreen({ token, me, active, onMe }: Props) {
  const [catalog, setCatalog] = useState<CosmeticItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [chestBusy, setChestBusy] = useState(false);
  const [referral, setReferral] = useState<ReferralLinkResponse | null>(null);
  const [clan, setClan] = useState<ClanMeResponse | null>(null);
  const [clanCode, setClanCode] = useState("");
  const [clanBusy, setClanBusy] = useState(false);
  const [clanError, setClanError] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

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
  }, [token]);

  useEffect(() => {
    if (!active) return;
    void load();
  }, [active, load]);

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

  const onChest = async () => {
    setChestBusy(true);
    try {
      await claimChest(token);
      onMe(await fetchMe(token));
    } finally {
      setChestBusy(false);
    }
  };

  const chest = me.chest;
  const pct = Math.min(100, (chest.progress / chest.target) * 100);

  return (
    <div className="profile-screen">
      <header>
        <h2>Профиль</h2>
        <p className="muted small">
          Серия {me.profile.streakDays} дн. · экипировка и сундук недели
        </p>
      </header>

      {referral && (
        <section className="profile-card glass-card">
          <h3>Пригласить друга</h3>
          <p className="muted small">{referral.hint}</p>
          {referral.botStartUrl ? (
            <p className="profile-share small">
              <a href={referral.botStartUrl} target="_blank" rel="noreferrer">
                Ссылка для Telegram
              </a>
            </p>
          ) : (
            <p className="muted small">
              Параметр: <code>{referral.startParam}</code>
            </p>
          )}
          <button
            type="button"
            className="profile-share-btn"
            disabled={shareBusy}
            onClick={async () => {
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
            }}
          >
            {shareBusy ? "Готовим…" : "Поделиться карточкой в чат"}
          </button>
          {shareError ? (
            <p className="profile-share-error small" role="alert">
              {shareError}
            </p>
          ) : null}
        </section>
      )}

      <section className="profile-card glass-card">
        <h3>Клан</h3>
        {clan?.clan ? (
          <>
            <p>
              <strong>{clan.clan.title}</strong> · код {clan.clan.code} ·{" "}
              {clan.clan.memberCount} чел.
            </p>
            <button
              type="button"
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
              Выйти
            </button>
          </>
        ) : (
          <>
            <p className="muted small">
              Вступи по коду (тест: FORGE1 / FORGE2) или через{" "}
              <code>chat_test1</code> в start.
            </p>
            <div className="profile-join-row">
              <input
                value={clanCode}
                onChange={(e) => setClanCode(e.target.value)}
                placeholder="FORGE1"
              />
              <button
                type="button"
                disabled={clanBusy || clanCode.trim().length < 2}
                onClick={async () => {
                  setClanBusy(true);
                  setClanError(null);
                  try {
                    setClan(await joinClan(token, clanCode.trim()));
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
        {clanError ? <p className="error small">{clanError}</p> : null}
      </section>

      <section className="profile-card glass-card">
        <h3>Сундук недели</h3>
        <p className="muted small">
          {chest.weekStart} · {chest.progress}/{chest.target} кликов
        </p>
        <div className="profile-bar">
          <div className="profile-bar__fill" style={{ width: `${pct}%` }} />
        </div>
        {chest.claimed ? (
          <p className="muted small">Сундук этой недели уже открыт.</p>
        ) : (
          <button
            type="button"
            className="btn-primary"
            disabled={!chest.canClaim || chestBusy}
            onClick={() => void onChest()}
          >
            {chestBusy ? "…" : "Открыть сундук"}
          </button>
        )}
      </section>

      <section className="profile-card glass-card profile-legal">
        <h3>Правовая информация</h3>
        <p className="muted small">
          Игра для развлечения. Монеты не выводятся. Подарки за активность — на
          усмотрение команды, без гарантии.
        </p>
        <div className="profile-legal__links">
          <a href="#legal/privacy">Конфиденциальность</a>
          <a href="#legal/terms">Пользовательское соглашение</a>
        </div>
      </section>

      <section className="profile-card glass-card">
        <h3>Косметика</h3>
        {loading ? (
          <p className="muted">Загрузка…</p>
        ) : (
          <ul className="profile-cosmetics">
            {catalog.map((c) => (
              <li key={c.id}>
                <div>
                  <strong>{c.title}</strong>
                  <p className="muted small">{c.description}</p>
                </div>
                {c.owned ? (
                  <button
                    type="button"
                    disabled={busy === c.id}
                    onClick={() =>
                      void onEquip(c.id, !c.equipped)
                    }
                  >
                    {c.equipped ? "Снять" : "Надеть"}
                  </button>
                ) : (
                  <span className="muted small">Не получено</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
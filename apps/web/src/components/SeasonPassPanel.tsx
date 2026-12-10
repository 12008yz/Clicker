import { useCallback, useEffect, useState } from "react";
import type { SeasonCurrentResponse } from "@tapforge/shared";
import {
  claimSeasonTier,
  createInvoice,
  fetchSeasonCurrent,
} from "../api";
import { shopInvoiceErrorFromUnknown } from "../lib/shopInvoiceError";
import "./SeasonPassPanel.css";

type Props = {
  token: string;
  active: boolean;
  onCoinsChange: (coins: string) => void;
  onPremiumPurchased?: () => void;
};

function rewardLabel(r: { coins?: number; cosmeticId?: string } | null): string {
  if (!r) return "—";
  if (r.coins) return `+${r.coins} 🪙`;
  if (r.cosmeticId) return "косметика";
  return "—";
}

function formatEndsAt(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function SeasonPassPanel({
  token,
  active,
  onCoinsChange,
  onPremiumPurchased,
}: Props) {
  const [data, setData] = useState<SeasonCurrentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const fresh = await fetchSeasonCurrent(token);
      setData(fresh);
    } catch {
      setError("season_load_failed");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!active) return;
    void load();
  }, [active, load]);

  const onClaim = async (tier: number, track: "free" | "premium") => {
    const key = `${track}-${tier}`;
    setBusy(key);
    try {
      const res = await claimSeasonTier(token, tier, track);
      onCoinsChange(res.profile.coins);
      setData({
        season: data?.season ?? null,
        progress: res.progress,
        tiers: res.tiers,
      });
    } catch {
      setError("season_claim_failed");
    } finally {
      setBusy(null);
    }
  };

  const buyPremium = async () => {
    if (!data?.season) return;
    try {
      setError(null);
      const { invoiceUrl } = await createInvoice(token, data.season.premiumSku);
      const tg = window.Telegram?.WebApp;
      if (tg?.openInvoice) {
        tg.openInvoice(invoiceUrl, (status) => {
          if (status === "paid") {
            onPremiumPurchased?.();
            void load();
          }
        });
      } else {
        window.open(invoiceUrl, "_blank", "noopener");
      }
    } catch (e) {
      setError(shopInvoiceErrorFromUnknown(e));
    }
  };

  if (loading) {
    return <p className="muted small">Сезон…</p>;
  }

  if (!data?.season || !data.progress) {
    return null;
  }

  const { season, progress, tiers } = data;
  const nextXp =
    tiers.find((t) => progress.seasonXp < t.xpRequired)?.xpRequired ??
    tiers[tiers.length - 1]?.xpRequired ??
    1;
  const barPct = Math.min(100, (progress.seasonXp / nextXp) * 100);

  return (
    <section className="season-pass">
      <header className="season-pass__head">
        <h2>{season.title}</h2>
        <p className="muted small">До {formatEndsAt(season.endsAt)}</p>
        <p className="season-pass__xp">
          Season XP: <strong>{progress.seasonXp}</strong>
        </p>
        <div className="season-pass__bar">
          <div className="season-pass__fill" style={{ width: `${barPct}%` }} />
        </div>
        {!progress.premiumUnlocked && (
          <button
            type="button"
            className="season-pass__premium"
            onClick={() => void buyPremium()}
          >
            Season Pass · {season.premiumStars} ⭐
          </button>
        )}
        {progress.premiumUnlocked && (
          <p className="season-pass__badge">Premium активен</p>
        )}
      </header>

      {error && <p className="error small">{error}</p>}

      <ul className="season-tier-list">
        {tiers.map((t) => (
          <li key={t.tier} className="season-tier">
            <div className="season-tier__meta">
              <strong>Тир {t.tier}</strong>
              <span className="muted small">{t.xpRequired} XP</span>
            </div>
            <div className="season-tier__tracks">
              <div className="season-tier__track">
                <span className="muted small">Free</span>
                <span>{rewardLabel(t.freeReward)}</span>
                {t.freeClaimed ? (
                  <span className="season-tier__done">✓</span>
                ) : (
                  <button
                    type="button"
                    disabled={!t.freeClaimable || busy !== null}
                    onClick={() => void onClaim(t.tier, "free")}
                  >
                    Забрать
                  </button>
                )}
              </div>
              <div className="season-tier__track season-tier__track--premium">
                <span className="muted small">Premium</span>
                <span>{rewardLabel(t.premiumReward)}</span>
                {t.premiumClaimed ? (
                  <span className="season-tier__done">✓</span>
                ) : (
                  <button
                    type="button"
                    disabled={!t.premiumClaimable || busy !== null}
                    onClick={() => void onClaim(t.tier, "premium")}
                  >
                    Забрать
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
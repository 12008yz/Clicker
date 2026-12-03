import { useEffect, useMemo, useState } from "react";
import type { MeResponse, ShopItem } from "@tapforge/shared";
import { SKU_AUTOCLICK_2H, parseSeasonPremiumSku } from "@tapforge/shared";
import { createInvoice, fetchShop } from "../api";
import { BoostArtThumb } from "../components/BoostArtThumb";
import { ShopBoostBanner } from "../components/ShopBoostBanner";
import { ShopOfferCard } from "../components/ShopOfferCard";
import { useBoostClock } from "../hooks/useBoostClock";
import {
  boostChipLabel,
  boostShortTitle,
  formatBoostRemaining,
  mapActiveBoosts,
} from "../lib/boost-ui";
import "./ShopScreen.css";

type Props = {
  token: string;
  me: MeResponse;
  onPurchased: () => void;
};

export function ShopScreen({ token, me, onPurchased }: Props) {
  const [items, setItems] = useState<ShopItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const now = useBoostClock(me.boosts.length);

  useEffect(() => {
    fetchShop()
      .then((rows) => rows.filter((item) => !parseSeasonPremiumSku(item.sku)))
      .then(setItems)
      .catch(() => setError("shop_load_failed"))
      .finally(() => setLoading(false));
  }, []);

  const catalogBySku = useMemo(
    () => new Map(items.map((i) => [i.sku, i])),
    [items],
  );

  const activeBoosts = useMemo(
    () => mapActiveBoosts(me.boosts, catalogBySku, now),
    [me.boosts, catalogBySku, now],
  );

  const sortedItems = useMemo(() => {
    const copy = [...items];
    copy.sort((a, b) => {
      if (a.sku === SKU_AUTOCLICK_2H) return -1;
      if (b.sku === SKU_AUTOCLICK_2H) return 1;
      return a.sku.localeCompare(b.sku);
    });
    return copy;
  }, [items]);

  const buy = async (sku: string) => {
    try {
      setError(null);
      const { invoiceUrl } = await createInvoice(token, sku);
      const tg = window.Telegram?.WebApp;
      if (tg?.openInvoice) {
        tg.openInvoice(invoiceUrl, (status) => {
          if (status === "paid") onPurchased();
        });
      } else {
        window.open(invoiceUrl, "_blank", "noopener");
        alert(
          "В браузере оплата Stars недоступна. Открой Mini App в Telegram или используй ссылку в новой вкладке.",
        );
      }
    } catch {
      setError("invoice_failed");
    }
  };

  if (loading) {
    return (
      <div className="shop-screen">
        <ShopBoostBanner catalogCount={0} activeCount={0} loading />
        <div className="shop-skeleton game-panel" aria-hidden />
        <div className="shop-skeleton game-panel" aria-hidden />
      </div>
    );
  }

  return (
    <div className="shop-screen">
      <ShopBoostBanner
        catalogCount={items.length}
        activeCount={activeBoosts.length}
      />

      {error && <p className="error shop-error">{error}</p>}

      {activeBoosts.length > 0 && (
        <section className="shop-active" aria-label="Активные усиления">
          <h3 className="shop-section-title">Сейчас работает</h3>
          <ul className="shop-active__list">
            {activeBoosts.map((b) => (
              <li key={b.sku} className="shop-active__item game-panel">
                <div className="shop-active__row">
                  <BoostArtThumb sku={b.sku} />
                  <div className="shop-active__meta">
                    <span className="shop-active__name">
                      {boostChipLabel(b.sku)} · {boostShortTitle(b.sku)}
                    </span>
                    <span className="shop-active__time">
                      {formatBoostRemaining(b.remainingSec)}
                    </span>
                  </div>
                </div>
                <div
                  className="game-bar shop-active__bar"
                  role="progressbar"
                  aria-valuenow={Math.round(b.pct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="game-bar__fill game-bar__fill--boost"
                    style={{ width: `${b.pct}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="shop-catalog" aria-label="Каталог усилений">
        <h3 className="shop-section-title">Каталог</h3>
        <ul className="shop-catalog__list">
          {sortedItems.map((item) => (
            <li key={item.sku}>
              <ShopOfferCard
                item={item}
                live={activeBoosts.some((b) => b.sku === item.sku)}
                onBuy={() => buy(item.sku)}
              />
            </li>
          ))}
        </ul>
        {!items.length && <p className="muted">Пока пусто</p>}
      </section>
    </div>
  );
}
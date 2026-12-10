import { useEffect, useMemo, useState } from "react";
import type { MeResponse, ShopItem } from "@tapforge/shared";
import {
  SKU_AUTOCLICK_2H,
  isGoldPackSku,
  parseSeasonPremiumSku,
} from "@tapforge/shared";
import { fetchShop } from "../api";
import { buyStarsSku } from "../lib/openStarsInvoice";
import { BoostArtThumb } from "../components/BoostArtThumb";
import { GoldPackCard } from "../components/GoldPackCard";
import { ShopBoostBanner } from "../components/ShopBoostBanner";
import { ShopOfferCard } from "../components/ShopOfferCard";
import { useBoostClock } from "../hooks/useBoostClock";
import { BoostActiveDetailSheet } from "../components/BoostActiveDetailSheet";
import {
  boostChipLabel,
  boostShortTitle,
  formatBoostRemaining,
  mapActiveBoosts,
  type ActiveBoostView,
} from "../lib/boost-ui";
import "./ShopScreen.css";

type Props = {
  token: string;
  me: MeResponse;
  onPurchased: () => void;
};

function isGoldItem(item: ShopItem): boolean {
  return Boolean(
    item.coinsGrant && BigInt(item.coinsGrant) > 0n,
  ) || isGoldPackSku(item.sku);
}

export function ShopScreen({ token, me, onPurchased }: Props) {
  const [items, setItems] = useState<ShopItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeDetail, setActiveDetail] = useState<ActiveBoostView | null>(null);
  const now = useBoostClock(me.boosts.length);

  useEffect(() => {
    fetchShop()
      .then((rows) => rows.filter((item) => !parseSeasonPremiumSku(item.sku)))
      .then(setItems)
      .catch(() => setError("Не удалось загрузить лавку."))
      .finally(() => setLoading(false));
  }, []);

  const goldPacks = useMemo(
    () =>
      [...items]
        .filter(isGoldItem)
        .sort((a, b) => a.starsPrice - b.starsPrice),
    [items],
  );

  const boostItems = useMemo(
    () => items.filter((i) => !isGoldItem(i)),
    [items],
  );

  const catalogBySku = useMemo(
    () => new Map(boostItems.map((i) => [i.sku, i])),
    [boostItems],
  );

  const activeBoosts = useMemo(
    () => mapActiveBoosts(me.boosts, catalogBySku, now),
    [me.boosts, catalogBySku, now],
  );

  const sortedBoosts = useMemo(() => {
    const copy = [...boostItems];
    copy.sort((a, b) => {
      if (a.sku === SKU_AUTOCLICK_2H) return -1;
      if (b.sku === SKU_AUTOCLICK_2H) return 1;
      return a.sku.localeCompare(b.sku);
    });
    return copy;
  }, [boostItems]);

  const buy = async (sku: string) => {
    setError(null);
    const result = await buyStarsSku(token, sku);
    if (!result.ok) {
      if (result.error) setError(result.error);
      return;
    }
    onPurchased();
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
        catalogCount={goldPacks.length + boostItems.length}
        activeCount={activeBoosts.length}
      />

      {error && <p className="error shop-error">{error}</p>}

      <section className="shop-gold" aria-label="Пополнение золота">
        <h3 className="shop-section-title">Пополнить золото</h3>
        <p className="shop-gold__lead muted small">
          Оплата только Telegram Stars. Зачисление сразу после оплаты.
        </p>
        <ul className="shop-gold__list">
          {goldPacks.map((item) => (
            <li key={item.sku}>
              <GoldPackCard item={item} onBuy={() => void buy(item.sku)} />
            </li>
          ))}
        </ul>
        {!goldPacks.length && (
          <p className="muted small">Пакеты золота скоро появятся в каталоге.</p>
        )}
      </section>

      {activeBoosts.length > 0 && (
        <section className="shop-active" aria-label="Активные усиления">
          <h3 className="shop-section-title">Сейчас работает</h3>
          <ul className="shop-active__list">
            {activeBoosts.map((b) => (
              <li key={b.sku}>
                <button
                  type="button"
                  className="shop-active__item game-panel shop-active__item--btn"
                  onClick={() => setActiveDetail(b)}
                >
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
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {activeDetail ? (
        <BoostActiveDetailSheet
          boost={activeDetail}
          onClose={() => setActiveDetail(null)}
        />
      ) : null}

      <section className="shop-catalog" aria-label="Каталог усилений">
        <h3 className="shop-section-title">Усиления за Stars</h3>
        <ul className="shop-catalog__list">
          {sortedBoosts.map((item) => (
            <li key={item.sku}>
              <ShopOfferCard
                item={item}
                live={activeBoosts.some((b) => b.sku === item.sku)}
                onBuy={() => void buy(item.sku)}
              />
            </li>
          ))}
        </ul>
        {!boostItems.length && <p className="muted">Пока пусто</p>}
      </section>
    </div>
  );
}
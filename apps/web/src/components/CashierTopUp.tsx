import { useEffect, useMemo, useRef, useState } from "react";
import type { MeResponse, ShopItem } from "@tapforge/shared";
import {
  SKU_AUTOCLICK_2H,
  isGoldPackSku,
  parseSeasonPremiumSku,
} from "@tapforge/shared";
import { createInvoice, fetchShop } from "../api";
import { shopInvoiceErrorFromUnknown } from "../lib/shopInvoiceError";
import { BoostArtThumb } from "./BoostArtThumb";
import { GoldPackCard } from "./GoldPackCard";
import { BoostPreviewSheet } from "./BoostPreviewSheet";
import { ShopOfferCard } from "./ShopOfferCard";
import { useBoostClock } from "../hooks/useBoostClock";
import {
  boostChipLabel,
  formatBoostRemaining,
  mapActiveBoosts,
} from "../lib/boost-ui";
import "./CashierTopUp.css";

type Props = {
  token: string;
  me: MeResponse;
  onPurchased: () => void;
  /** Сразу раскрыть блок покупки усилений (с главной). */
  initialBoostsOpen?: boolean;
  /** Кнопка пакета золота в компактном списке (например «Взять»). */
  goldCompactBuyLabel?: string;
};

function isGoldItem(item: ShopItem): boolean {
  return (
    Boolean(item.coinsGrant && BigInt(item.coinsGrant) > 0n) ||
    isGoldPackSku(item.sku)
  );
}

export function CashierTopUp({
  token,
  me,
  onPurchased,
  initialBoostsOpen = false,
  goldCompactBuyLabel,
}: Props) {
  const [items, setItems] = useState<ShopItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [boostsOpen, setBoostsOpen] = useState(initialBoostsOpen);
  const [previewItem, setPreviewItem] = useState<ShopItem | null>(null);
  const boostsSectionRef = useRef<HTMLDivElement>(null);
  const now = useBoostClock(me.boosts.length);

  useEffect(() => {
    fetchShop()
      .then((rows) => rows.filter((item) => !parseSeasonPremiumSku(item.sku)))
      .then(setItems)
      .catch(() => setError("Не удалось загрузить каталог. Обнови страницу."))
      .finally(() => setLoading(false));
  }, []);

  const boostsFocusMode = initialBoostsOpen;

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
    } catch (e) {
      setError(shopInvoiceErrorFromUnknown(e));
    }
  };

  if (loading) {
    return (
      <div className="cashier-topup">
        <div className="cashier-topup__skel" aria-hidden />
        <div className="cashier-topup__skel cashier-topup__skel--short" aria-hidden />
      </div>
    );
  }

  return (
    <div className="cashier-topup">
      <p className="cashier-topup__lead muted small">
        Оплата Telegram Stars · зачисление сразу после оплаты
      </p>

      {error && <p className="error cashier-topup__error">{error}</p>}

      {activeBoosts.length > 0 && (
        <ul className="cashier-topup__active" aria-label="Активные усиления">
          {activeBoosts.map((b) => (
            <li key={b.sku} className="cashier-topup__active-item">
              <BoostArtThumb sku={b.sku} size="xs" />
              <span className="cashier-topup__active-name">
                {boostChipLabel(b.sku)}
              </span>
              <span className="cashier-topup__active-time">
                {formatBoostRemaining(b.remainingSec)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {!boostsFocusMode && (
        <>
          <ul className="cashier-topup__grid">
            {goldPacks.map((item) => (
              <li key={item.sku}>
                <GoldPackCard
                  item={item}
                  compact
                  compactBuyLabel={goldCompactBuyLabel}
                  onBuy={() => void buy(item.sku)}
                />
              </li>
            ))}
          </ul>

          {!goldPacks.length && (
            <p className="muted small cashier-topup__empty">
              Пакеты золота скоро появятся в каталоге.
            </p>
          )}
        </>
      )}

      {boostItems.length > 0 &&
        (boostsFocusMode ? (
          <ul
            className="cashier-topup__boost-list cashier-topup__boost-list--focus"
            aria-label="Каталог усилений"
          >
            {sortedBoosts.map((item) => (
              <li key={item.sku}>
                <ShopOfferCard
                  item={item}
                  variant="strip"
                  live={activeBoosts.some((b) => b.sku === item.sku)}
                  onBuy={() => void buy(item.sku)}
                  onOpenPreview={() => setPreviewItem(item)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <div className="cashier-topup__more" ref={boostsSectionRef}>
            <button
              type="button"
              className="cashier-topup__more-toggle"
              aria-expanded={boostsOpen}
              onClick={() => setBoostsOpen((v) => !v)}
            >
              <span>Усиления за Stars</span>
              <span className="cashier-topup__more-count">{boostItems.length}</span>
              <span
                className={`cashier-topup__chevron${boostsOpen ? " cashier-topup__chevron--open" : ""}`}
                aria-hidden
              >
                ›
              </span>
            </button>
            {boostsOpen && (
              <ul className="cashier-topup__boost-list">
                {sortedBoosts.map((item) => (
                  <li key={item.sku}>
                    <ShopOfferCard
                      item={item}
                      variant="strip"
                      live={activeBoosts.some((b) => b.sku === item.sku)}
                      onBuy={() => void buy(item.sku)}
                      onOpenPreview={() => setPreviewItem(item)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}

      {boostsFocusMode && !boostItems.length && (
        <p className="muted small cashier-topup__empty">
          Усиления скоро появятся в каталоге.
        </p>
      )}

      {previewItem ? (
        <BoostPreviewSheet
          item={previewItem}
          live={activeBoosts.some((b) => b.sku === previewItem.sku)}
          onClose={() => setPreviewItem(null)}
          onBuy={() => {
            const sku = previewItem.sku;
            setPreviewItem(null);
            void buy(sku);
          }}
        />
      ) : null}
    </div>
  );
}
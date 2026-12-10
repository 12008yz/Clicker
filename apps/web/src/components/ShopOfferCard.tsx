import type { ShopItem } from "@tapforge/shared";
import { SKU_AUTOCLICK_2H } from "@tapforge/shared";
import { boostArtSrc } from "../lib/boost-art";
import {
  boostEffectHeadline,
  boostShortTitle,
  formatDurationShort,
} from "../lib/boost-ui";
import { BoostArtThumb } from "./BoostArtThumb";
import "./ShopOfferCard.css";

type Props = {
  item: ShopItem;
  live: boolean;
  onBuy: () => void;
  /** Узкая строка без большого баннера (модалка кассы). */
  variant?: "card" | "strip";
  /** Строка в кассе: тап открывает превью вместо мгновенной покупки. */
  onOpenPreview?: () => void;
};

export function ShopOfferCard({
  item,
  live,
  onBuy,
  variant = "card",
  onOpenPreview,
}: Props) {
  const featured = item.sku === SKU_AUTOCLICK_2H;
  const art = boostArtSrc(item.sku);

  if (variant === "strip") {
    const openPreview = onOpenPreview ?? onBuy;
    return (
      <article
        className={[
          "shop-offer-strip",
          onOpenPreview ? "shop-offer-strip--preview" : "",
          live ? "shop-offer-strip--live" : "",
          featured ? "shop-offer-strip--featured" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <button
          type="button"
          className="shop-offer-strip__main"
          onClick={openPreview}
          aria-label={
            onOpenPreview
              ? `Подробнее: ${boostShortTitle(item.sku)}`
              : `${live ? "Продлить" : "Купить"} ${boostShortTitle(item.sku)} за ${item.starsPrice} Stars`
          }
        >
          <BoostArtThumb sku={item.sku} size="xs" />
          <div className="shop-offer-strip__body">
            <span className="shop-offer-strip__title">
              {boostShortTitle(item.sku)}
              {live && <span className="shop-offer-strip__live">активно</span>}
            </span>
            <span className="shop-offer-strip__meta muted small">
              {formatDurationShort(item.durationSec)}
            </span>
          </div>
          {onOpenPreview ? (
            <span className="shop-offer-strip__chevron" aria-hidden>
              ›
            </span>
          ) : (
            <span className="shop-offer-strip__buy-inline">
              {item.starsPrice}
              <span aria-hidden>⭐</span>
            </span>
          )}
        </button>
      </article>
    );
  }

  return (
    <article
      className={[
        "shop-offer",
        featured ? "shop-offer--featured" : "",
        live ? "shop-offer--live" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {featured && <span className="shop-offer__ribbon">Хит</span>}
      <div className="shop-offer__art-wrap">
        {art ? (
          <img
            className="shop-offer__art"
            src={art}
            alt=""
            width={400}
            height={400}
            decoding="async"
            loading="lazy"
          />
        ) : (
          <div className="shop-offer__art shop-offer__art--fallback" />
        )}
        <p className="shop-offer__art-effect">{boostEffectHeadline(item.sku)}</p>
        {live && <span className="shop-offer__live-pill shop-offer__live-on-art">ON</span>}
        <span className="shop-offer__duration-badge">
          {formatDurationShort(item.durationSec)}
        </span>
      </div>
      <div className="shop-offer__body">
        <h4 className="shop-offer__title">{boostShortTitle(item.sku)}</h4>
        <div className="shop-offer__footer">
          <div
            className="shop-offer__price-badge"
            aria-label={`Цена ${item.starsPrice} Stars`}
          >
            <span className="shop-offer__stars">{item.starsPrice}</span>
            <span aria-hidden>⭐</span>
          </div>
          <button
            type="button"
            className="btn-game shop-offer__cta"
            onClick={onBuy}
          >
            {live ? "Продлить" : "Купить"}
          </button>
        </div>
      </div>
    </article>
  );
}
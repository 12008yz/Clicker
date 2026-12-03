import type { ShopItem } from "@tapforge/shared";
import { SKU_AUTOCLICK_2H } from "@tapforge/shared";
import { boostArtSrc } from "../lib/boost-art";
import {
  boostEffectHeadline,
  boostShortTitle,
  formatDurationShort,
} from "../lib/boost-ui";
import "./ShopOfferCard.css";

type Props = {
  item: ShopItem;
  live: boolean;
  onBuy: () => void;
};

export function ShopOfferCard({ item, live, onBuy }: Props) {
  const featured = item.sku === SKU_AUTOCLICK_2H;
  const art = boostArtSrc(item.sku);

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
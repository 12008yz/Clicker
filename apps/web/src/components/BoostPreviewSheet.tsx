import type { ShopItem } from "@tapforge/shared";
import { boostArtSrc } from "../lib/boost-art";
import {
  boostKidDescription,
  boostShortTitle,
  formatDurationShort,
} from "../lib/boost-ui";
import { BoostArtThumb } from "./BoostArtThumb";
import "./BoostPreviewSheet.css";

type Props = {
  item: ShopItem;
  live: boolean;
  onClose: () => void;
  onBuy: () => void;
};

export function BoostPreviewSheet({ item, live, onClose, onBuy }: Props) {
  const art = boostArtSrc(item.sku);

  return (
    <div
      className="boost-preview-backdrop"
      role="dialog"
      aria-modal
      aria-label={boostShortTitle(item.sku)}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="boost-preview-sheet">
        <button
          type="button"
          className="boost-preview-sheet__close"
          aria-label="Назад"
          onClick={onClose}
        >
          ×
        </button>
        <div className="boost-preview-sheet__art">
          {art ? (
            <img src={art} alt="" width={320} height={180} decoding="async" />
          ) : (
            <BoostArtThumb sku={item.sku} size="md" />
          )}
          <span className="boost-preview-sheet__duration">
            {formatDurationShort(item.durationSec)}
          </span>
          {live ? (
            <span className="boost-preview-sheet__live">Уже работает</span>
          ) : null}
        </div>
        <h3 className="boost-preview-sheet__title">
          {boostShortTitle(item.sku)}
        </h3>
        <p className="boost-preview-sheet__desc">{boostKidDescription(item.sku)}</p>
        <p
          className="boost-preview-sheet__price"
          aria-label={`Цена ${item.starsPrice} Stars`}
        >
          <span className="boost-preview-sheet__price-num">{item.starsPrice}</span>
          <span aria-hidden>⭐</span>
        </p>
        <button
          type="button"
          className="btn-game boost-preview-sheet__buy"
          onClick={onBuy}
        >
          {live ? "Продлить" : "Купить"}
        </button>
      </div>
    </div>
  );
}
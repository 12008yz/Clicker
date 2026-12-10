import { SKU_MULT_X2_1H } from "@tapforge/shared";
import type { ActiveBoostView } from "../lib/boost-ui";
import { boostArtSrc } from "../lib/boost-art";
import {
  boostEarnLabel,
  boostEarnsCoins,
  boostKidDescription,
  boostShortTitle,
  formatBoostRemaining,
} from "../lib/boost-ui";
import { formatCoinBalance } from "../lib/format";
import { BoostArtThumb } from "./BoostArtThumb";
import "./BoostPreviewSheet.css";

type Props = {
  boost: ActiveBoostView;
  onClose: () => void;
};

export function BoostActiveDetailSheet({ boost, onClose }: Props) {
  const art = boostArtSrc(boost.sku);
  const coins = BigInt(boost.coinsEarned);
  const earnText = boostEarnLabel(boost.sku, boost.coinsEarned);

  return (
    <div
      className="boost-preview-backdrop"
      role="dialog"
      aria-modal
      aria-label={`Усиление ${boostShortTitle(boost.sku)}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="boost-preview-sheet">
        <button
          type="button"
          className="boost-preview-sheet__close"
          aria-label="Закрыть"
          onClick={onClose}
        >
          ×
        </button>
        <div className="boost-preview-sheet__art">
          {art ? (
            <img src={art} alt="" width={320} height={180} decoding="async" />
          ) : (
            <BoostArtThumb sku={boost.sku} size="md" />
          )}
          <span className="boost-preview-sheet__duration">
            {formatBoostRemaining(boost.remainingSec)}
          </span>
          <span className="boost-preview-sheet__live">Работает</span>
        </div>
        <h3 className="boost-preview-sheet__title">
          {boostShortTitle(boost.sku)}
        </h3>
        <p className="boost-preview-sheet__desc">{boostKidDescription(boost.sku)}</p>
        <p className="boost-preview-sheet__desc boost-active-detail__earn">
          {boostEarnsCoins(boost.sku) && coins > 0n ? (
            <>
              <strong>+{formatCoinBalance(boost.coinsEarned)}</strong>
              <span className="muted small">
                {" "}
                {boost.sku === SKU_MULT_X2_1H
                  ? "доп. золота от ×2"
                  : "за сессию этого усиления"}
              </span>
            </>
          ) : (
            earnText
          )}
        </p>
        <button
          type="button"
          className="btn-game boost-preview-sheet__buy"
          onClick={onClose}
        >
          Понятно
        </button>
      </div>
    </div>
  );
}
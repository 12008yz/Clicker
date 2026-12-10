import type { ShopItem } from "@tapforge/shared";
import "./GoldPackCard.css";

type Props = {
  item: ShopItem;
  onBuy: () => void;
  /** Компактная карточка для модалки пополнения. */
  compact?: boolean;
  /** Подпись на кнопке в компактном виде (по умолчанию — цена в Stars). */
  compactBuyLabel?: string;
};

function formatGold(amount: string): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return amount;
  return n.toLocaleString("ru-RU");
}

export function GoldPackCard({
  item,
  onBuy,
  compact = false,
  compactBuyLabel,
}: Props) {
  const gold = item.coinsGrant ?? "0";

  if (compact) {
    return (
      <article className="gold-pack gold-pack--strip">
        <span className="coin-ico gold-pack__coin gold-pack__coin--sm" aria-hidden />
        <div className="gold-pack__strip-body">
          <span className="gold-pack__strip-amount">+{formatGold(gold)}</span>
          <span className="gold-pack__strip-title">{item.title}</span>
        </div>
        <button
          type="button"
          className="gold-pack__strip-buy"
          onClick={onBuy}
          aria-label={
            compactBuyLabel
              ? `${compactBuyLabel}: ${item.title}`
              : `Купить ${item.title} за ${item.starsPrice} Stars`
          }
        >
          {compactBuyLabel ?? (
            <>
              {item.starsPrice}
              <span aria-hidden>⭐</span>
            </>
          )}
        </button>
      </article>
    );
  }

  return (
    <article className="gold-pack">
      <div className="gold-pack__icon" aria-hidden>
        <span className="coin-ico gold-pack__coin" />
      </div>
      <div className="gold-pack__body">
        <h4 className="gold-pack__title">{item.title}</h4>
        <p className="gold-pack__amount">+{formatGold(gold)} золота</p>
        <p className="gold-pack__desc muted small">{item.description}</p>
      </div>
      <div className="gold-pack__cta-wrap">
        <div
          className="gold-pack__price"
          aria-label={`Цена ${item.starsPrice} Stars`}
        >
          <span>{item.starsPrice}</span>
          <span aria-hidden>⭐</span>
        </div>
        <button type="button" className="btn-game gold-pack__btn" onClick={onBuy}>
          Купить
        </button>
      </div>
    </article>
  );
}
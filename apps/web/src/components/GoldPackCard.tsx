import type { ShopItem } from "@tapforge/shared";
import "./GoldPackCard.css";

type Props = {
  item: ShopItem;
  onBuy: () => void;
};

function formatGold(amount: string): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return amount;
  return n.toLocaleString("ru-RU");
}

export function GoldPackCard({ item, onBuy }: Props) {
  const gold = item.coinsGrant ?? "0";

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
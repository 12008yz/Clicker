import { useEffect, useState } from "react";
import type { ShopItem } from "@tapforge/shared";
import { SKU_AUTOCLICK_2H, parseSeasonPremiumSku } from "@tapforge/shared";
import { createInvoice, fetchShop } from "../api";
import "./ShopScreen.css";

type Props = {
  token: string;
  onPurchased: () => void;
};

export function ShopScreen({ token, onPurchased }: Props) {
  const [items, setItems] = useState<ShopItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchShop()
      .then((rows) => rows.filter((item) => !parseSeasonPremiumSku(item.sku)))
      .then(setItems)
      .catch(() => setError("shop_load_failed"))
      .finally(() => setLoading(false));
  }, []);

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

  if (loading) return <p className="muted">Загрузка магазина…</p>;

  return (
    <div className="shop-screen">
      <h2 className="screen-title">Усиления</h2>
      <p className="screen-sub">
        Усилители за Telegram Stars. Покупка только внутри Telegram.
      </p>
      {error && <p className="error">{error}</p>}
      {items.map((item) => (
        <article key={item.sku} className="shop-card glass-card">
          <h3>
            {item.title}
            {item.sku === SKU_AUTOCLICK_2H && (
              <span className="shop-badge">2ч</span>
            )}
          </h3>
          <p>{item.description}</p>
          <button type="button" className="btn-primary" onClick={() => buy(item.sku)}>
            {item.starsPrice} ⭐
          </button>
        </article>
      ))}
      {!items.length && <p className="muted">Пока пусто</p>}
    </div>
  );
}

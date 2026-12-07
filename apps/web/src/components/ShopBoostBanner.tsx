import bannerSrc from "../assets/shop-boost-banner.jpg";
import "./ShopBoostBanner.css";

type Props = {
  catalogCount: number;
  activeCount: number;
  loading?: boolean;
};

export function ShopBoostBanner({
  catalogCount,
  activeCount,
  loading = false,
}: Props) {
  return (
    <header className="shop-banner" aria-labelledby="shop-banner-title">
      <img
        className="shop-banner__img"
        src={bannerSrc}
        alt=""
        width={800}
        height={320}
        decoding="async"
      />
      <div className="shop-banner__scrim" aria-hidden />
      <div className="shop-banner__body">
        <p className="shop-banner__eyebrow">
          {loading ? "…" : "TapForge · Касса"}
        </p>
        <h2 id="shop-banner-title" className="shop-banner__title">
          Золото и усиления
        </h2>
        <p className="shop-banner__lead">
          Пополнение кошелька за Telegram Stars
        </p>
        {!loading && (
          <div className="shop-banner__chips">
            <span className="shop-banner__chip">
              <span aria-hidden>⭐</span> {catalogCount} в каталоге
            </span>
            {activeCount > 0 && (
              <span className="shop-banner__chip shop-banner__chip--live">
                <span className="shop-banner__pulse" aria-hidden />
                {activeCount} активно
              </span>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
import { useCallback, useEffect, useMemo, useState } from "react";
import type { MeResponse } from "@tapforge/shared";
import {
  COINS_PER_DIAMOND,
  EXCHANGE_DIAMONDS_MAX_PER_REQUEST,
  REWARD_SHOWCASE_SLIDES,
  coinsForDiamondCount,
} from "@tapforge/shared";
import { exchangeCoinsForDiamonds, fetchExchangeInfo } from "../api";
import "./RewardsScreen.css";

type Props = {
  token: string;
  me: MeResponse;
  active: boolean;
  onProfile: (patch: { coins: string; diamonds: string }) => void;
};

export function RewardsScreen({ token, me, active, onProfile }: Props) {
  const [slide, setSlide] = useState(0);
  const [count, setCount] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [coinsPerDiamond, setCoinsPerDiamond] = useState(COINS_PER_DIAMOND);

  useEffect(() => {
    if (!active) return;
    void fetchExchangeInfo()
      .then((info) => setCoinsPerDiamond(info.coinsPerDiamond))
      .catch(() => {
        /* keep default */
      });
  }, [active]);

  const coinsBalance = BigInt(me.profile.coins);
  const diamondsBalance = BigInt(me.profile.diamonds ?? "0");
  const cost = useMemo(
    () => coinsForDiamondCount(count) || BigInt(count * coinsPerDiamond),
    [count, coinsPerDiamond],
  );
  const canAfford = coinsBalance >= cost;

  const onExchange = useCallback(async () => {
    if (!canAfford || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await exchangeCoinsForDiamonds(token, count);
      onProfile({
        coins: res.profile.coins,
        diamonds: res.profile.diamonds,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "exchange_failed");
    } finally {
      setBusy(false);
    }
  }, [busy, canAfford, count, onProfile, token]);

  const slides = REWARD_SHOWCASE_SLIDES;
  const current = slides[slide] ?? slides[0];
  const bannerUrl = current.bannerImage
    ? `${import.meta.env.BASE_URL}promo/${current.bannerImage}`
    : null;

  return (
    <div className="rewards-screen">
      <header className="rewards-screen__head">
        <h2 className="rewards-screen__club-title">TapForge Club</h2>
        <p className="screen-sub">
          Меняй монеты на бриллианты. Подарки — скоро, без гарантии курса.
        </p>
      </header>

      <div
        className="rewards-hero"
        style={
          bannerUrl
            ? { backgroundImage: `url(${bannerUrl})` }
            : undefined
        }
      >
        <div className="rewards-hero__shade" aria-hidden />
        <div className="rewards-hero__content" aria-live="polite">
          <span className="rewards-hero__emoji" aria-hidden>
            {current.emoji}
          </span>
          <h3>{current.title}</h3>
          <p>{current.subtitle}</p>
          {current.comingSoon ? (
            <span className="rewards-hero__badge">скоро</span>
          ) : (
            <span className="rewards-hero__badge rewards-hero__badge--live">
              сезон
            </span>
          )}
        </div>
        <div className="rewards-hero__dots" role="tablist">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={i === slide}
              aria-label={s.title}
              className={i === slide ? "active" : ""}
              onClick={() => setSlide(i)}
            />
          ))}
        </div>
        <CarouselNav
          onPrev={() => setSlide((i) => (i - 1 + slides.length) % slides.length)}
          onNext={() => setSlide((i) => (i + 1) % slides.length)}
        />
      </div>

      <section className="rewards-exchange club-card">
        <h3 className="rewards-exchange__title">Обмен валюты</h3>
        <div className="rewards-exchange__balances">
          <span className="rewards-exchange__bal">
            <span className="coin-ico" aria-hidden />
            {Number(coinsBalance).toLocaleString("ru-RU")}
          </span>
          <span className="rewards-exchange__bal">
            <span className="diamond-ico" aria-hidden />
            {Number(diamondsBalance).toLocaleString("ru-RU")}
          </span>
        </div>

        <p className="rewards-exchange__rate muted small">
          {coinsPerDiamond.toLocaleString("ru-RU")} монет = 1 бриллиант
        </p>

        <label className="rewards-exchange__field">
          <span>Купить бриллиантов</span>
          <input
            type="range"
            min={1}
            max={EXCHANGE_DIAMONDS_MAX_PER_REQUEST}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
          />
          <strong>{count}</strong>
        </label>
        <p className="rewards-exchange__cost muted small">
          Списать: {cost.toLocaleString("ru-RU")} монет
        </p>

        {error && <p className="error small">{error}</p>}

        <button
          type="button"
          className="btn-primary rewards-exchange__btn"
          disabled={!canAfford || busy}
          onClick={() => void onExchange()}
        >
          {canAfford ? "Обменять на бриллианты" : "Не хватает монет"}
        </button>
      </section>

      <section className="rewards-redeem club-card">
        <h3 className="rewards-redeem__title">Потратить бриллианты</h3>
        <p className="muted small">
          Подарки Telegram, Stars и GRAM появятся в следующих обновлениях. Без
          фиксированного курса и автовывода.
        </p>
        <ul className="rewards-redeem__list">
          <li>
            🎁 Подарок <span className="rewards-carousel__badge">скоро</span>
          </li>
          <li>
            ⭐ Stars <span className="rewards-carousel__badge">скоро</span>
          </li>
          <li>
            💎 GRAM <span className="rewards-carousel__badge">скоро</span>
          </li>
        </ul>
        <button type="button" className="btn-ghost" disabled>
          Выбрать награду
        </button>
      </section>
    </div>
  );
}

function CarouselNav({
  onPrev,
  onNext,
}: {
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div className="rewards-carousel__nav">
      <button type="button" className="btn-ghost" onClick={onPrev} aria-label="Назад">
        ‹
      </button>
      <button type="button" className="btn-ghost" onClick={onNext} aria-label="Вперёд">
        ›
      </button>
    </div>
  );
}
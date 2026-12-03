import { useCallback, useEffect, useMemo, useState } from "react";
import type { MeResponse } from "@tapforge/shared";
import {
  COINS_PER_DIAMOND,
  REWARD_SHOWCASE_SLIDES,
  coinsForDiamondCount,
  maxDiamondsForCoins,
} from "@tapforge/shared";
import {
  exchangeCoinsForDiamonds,
  fetchExchangeInfo,
  fetchExchangeLimits,
} from "../api";
import { RewardsCarousel } from "../components/RewardsCarousel";
import "./RewardsScreen.css";

type Props = {
  token: string;
  me: MeResponse;
  active: boolean;
  onProfile: (patch: { coins: string; diamonds: string }) => void;
};

export function RewardsScreen({ token, me, active, onProfile }: Props) {
  const [slide, setSlide] = useState(0);
  /** `null` = подставить максимум за баланс (сразу, без кадра с 0). */
  const [sliderValue, setSliderValue] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [coinsPerDiamond, setCoinsPerDiamond] = useState(COINS_PER_DIAMOND);
  const [weeklyMintable, setWeeklyMintable] = useState<number | null>(null);
  const [weeklyMintCap, setWeeklyMintCap] = useState<number | null>(null);
  const [weeklyMinted, setWeeklyMinted] = useState<number | null>(null);

  const refreshLimits = useCallback(() => {
    if (!token) return;
    void fetchExchangeLimits(token)
      .then((limits) => {
        setCoinsPerDiamond(limits.coinsPerDiamond);
        setWeeklyMintable(limits.diamondsMintableThisWeek);
        setWeeklyMintCap(limits.weeklyMintCap);
        setWeeklyMinted(limits.diamondsMintedThisWeek);
      })
      .catch(() => {
        void fetchExchangeInfo()
          .then((info) => {
            setCoinsPerDiamond(info.coinsPerDiamond);
            setWeeklyMintCap(info.weeklyMintCap);
          })
          .catch(() => {
            /* keep default */
          });
      });
  }, [token]);

  useEffect(() => {
    if (!active) return;
    refreshLimits();
  }, [active, refreshLimits]);

  const coinsBalance = BigInt(me.profile.coins);
  const diamondsBalance = BigInt(me.profile.diamonds ?? "0");
  const maxDiamonds = useMemo(
    () =>
      maxDiamondsForCoins(
        coinsBalance,
        coinsPerDiamond,
        weeklyMintable ?? undefined,
      ),
    [coinsBalance, coinsPerDiamond, weeklyMintable],
  );

  useEffect(() => {
    if (!active) {
      setSliderValue(null);
      return;
    }
    setSliderValue(null);
  }, [active, maxDiamonds]);

  const count =
    sliderValue !== null
      ? sliderValue
      : maxDiamonds > 0
        ? maxDiamonds
        : 0;

  const cost = useMemo(
    () => coinsForDiamondCount(count, coinsPerDiamond),
    [count, coinsPerDiamond],
  );
  const limitsReady = weeklyMintable !== null;
  const canExchange = limitsReady && maxDiamonds > 0 && count >= 1;

  const onExchange = useCallback(async () => {
    if (!canExchange || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await exchangeCoinsForDiamonds(token, count);
      onProfile({
        coins: res.profile.coins,
        diamonds: res.profile.diamonds,
      });
      setWeeklyMinted(res.weeklyMinted);
      setWeeklyMintCap(res.weeklyCap);
      setWeeklyMintable(Math.max(0, res.weeklyCap - res.weeklyMinted));
      refreshLimits();
    } catch (e) {
      const key = e instanceof Error ? e.message : "exchange_failed";
      if (key === "weekly_cap_exceeded") {
        setError("На этой неделе лимит чеканки бриллиантов.");
      } else if (key === "insufficient_coins") {
        setError("Не хватает монет.");
      } else {
        setError(key);
      }
    } finally {
      setBusy(false);
    }
  }, [busy, canExchange, count, onProfile, refreshLimits, token]);

  const setDiamonds = (next: number) => {
    if (maxDiamonds <= 0) return;
    setSliderValue(Math.min(maxDiamonds, Math.max(1, next)));
  };

  const current = REWARD_SHOWCASE_SLIDES[slide];

  return (
    <div className="rewards-screen">
      <header className="rewards-screen__head">
        <h2 className="rewards-screen__club-title">Лавка призов</h2>
        <p className="screen-sub">
          Монеты → бриллианты → приз
        </p>
      </header>

      <RewardsCarousel
        slides={REWARD_SHOWCASE_SLIDES}
        active={active}
        index={slide}
        onIndex={setSlide}
      />

      <section className="rewards-exchange club-card">
        <p className="rewards-step">Шаг 1</p>
        <h3 className="rewards-exchange__title">Слить монеты</h3>
        <div className="rewards-exchange__balances">
          <span className="rewards-exchange__bal">
            <span className="coin-ico" aria-hidden />
            {Number(coinsBalance).toLocaleString("ru-RU")}
          </span>
          <span className="rewards-exchange__arrow" aria-hidden>
            →
          </span>
          <span className="rewards-exchange__bal">
            <span className="diamond-ico" aria-hidden />
            {Number(diamondsBalance).toLocaleString("ru-RU")}
          </span>
        </div>

        <p className="rewards-exchange__rate muted small">
          {coinsPerDiamond.toLocaleString("ru-RU")} монет · 1 бриллиант
        </p>

        <div className="exchange-slider">
          <div className="exchange-slider__head">
            <span className="muted small">Бриллиантов</span>
            <span className="exchange-slider__max muted small">
              макс. {maxDiamonds.toLocaleString("ru-RU")}
              {weeklyMintCap != null && (
                <>
                  {" "}
                  · неделя {weeklyMinted ?? 0}/{weeklyMintCap}
                </>
              )}
            </span>
          </div>
          <p className="exchange-slider__value">
            <span className="diamond-ico diamond-ico--sm" aria-hidden />
            <strong>{count.toLocaleString("ru-RU")}</strong>
          </p>
          <input
            type="range"
            className="exchange-slider__range"
            min={maxDiamonds > 0 ? 1 : 0}
            max={Math.max(maxDiamonds, 1)}
            value={maxDiamonds > 0 ? count : 0}
            disabled={maxDiamonds === 0}
            onChange={(e) => setDiamonds(Number(e.target.value))}
          />
          <p className="rewards-exchange__cost muted small">
            Списание: {cost.toLocaleString("ru-RU")} монет
          </p>
        </div>

        {error && <p className="error small">{error}</p>}

        <button
          type="button"
          className="btn-primary rewards-exchange__btn"
          disabled={!canExchange || busy}
          onClick={() => void onExchange()}
        >
          {canExchange
            ? "Забрать бриллианты"
            : !limitsReady
              ? "Загрузка лимитов…"
              : weeklyMintable === 0
                ? "Лимит недели исчерпан"
                : `Минимум ${coinsPerDiamond.toLocaleString("ru-RU")} монет`}
        </button>
      </section>

      <section className="rewards-redeem club-card">
        <p className="rewards-step">Шаг 2</p>
        <h3 className="rewards-redeem__title">Выбрать приз</h3>
        <p className="rewards-redeem__lead">
          Сейчас в карусели: <strong>{current?.title}</strong>. Меняешь
          бриллианты — получаешь это.
        </p>
        <ul className="rewards-redeem__list">
          {REWARD_SHOWCASE_SLIDES.map((s) => (
            <li key={s.id}>
              <span className="rewards-redeem__ico" aria-hidden>
                {s.emoji}
              </span>
              <span className="rewards-redeem__name">{s.title}</span>
              <button
                type="button"
                className="rewards-redeem__pick"
                onClick={() => setSlide(REWARD_SHOWCASE_SLIDES.indexOf(s))}
              >
                смотреть
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            document
              .querySelector(".rewards-carousel")
              ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }}
        >
          К призу: {current?.title ?? "витрина"}
        </button>
      </section>
    </div>
  );
}
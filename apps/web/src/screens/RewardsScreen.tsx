import { useCallback, useEffect, useMemo, useState } from "react";
import type { MeResponse } from "@tapforge/shared";
import {
  COINS_PER_DIAMOND,
  EXCHANGE_DIAMONDS_WEEKLY_CAP,
  REWARD_SHOWCASE_SLIDES,
  coinsForDiamondCount,
  maxDiamondsForCoins,
} from "@tapforge/shared";
import {
  exchangeCoinsForDiamonds,
  fetchExchangeInfo,
  fetchExchangeLimits,
} from "../api";
import type { LootStatusResponse } from "@tapforge/shared";
import { LootPlayPanel } from "../components/LootPlayPanel";
import { RewardsCarousel } from "../components/RewardsCarousel";
import { fetchLootStatus } from "../api";
import "./RewardsScreen.css";

type Props = {
  token: string;
  me: MeResponse;
  active: boolean;
  pendingTaps?: number;
  beforeSpend?: () => Promise<boolean>;
  onProfile: (patch: { coins: string; diamonds: string }) => void;
};

function spendErrorMessage(key: string): string {
  if (key === "request_timeout") {
    return "Сервер долго не отвечает. Подожди пару секунд и попробуй снова.";
  }
  if (key === "rate_limit_unavailable") {
    return "Сервер перегружен. Подожди и снова открой лавку.";
  }
  return key;
}

export function RewardsScreen({
  token,
  me,
  active,
  pendingTaps = 0,
  beforeSpend,
  onProfile,
}: Props) {
  const [slide, setSlide] = useState(0);
  /** `null` = подставить максимум за баланс (сразу, без кадра с 0). */
  const [sliderValue, setSliderValue] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limitsNotice, setLimitsNotice] = useState<string | null>(null);
  const [coinsPerDiamond, setCoinsPerDiamond] = useState(COINS_PER_DIAMOND);
  const [weeklyMintable, setWeeklyMintable] = useState<number | null>(null);
  const [weeklyMintCap, setWeeklyMintCap] = useState<number | null>(null);
  const [weeklyMinted, setWeeklyMinted] = useState<number | null>(null);
  const [lootStatus, setLootStatus] = useState<LootStatusResponse | null>(null);

  const refreshLimits = useCallback(() => {
    if (!token) return;
    void fetchExchangeLimits(token)
      .then((limits) => {
        setLimitsNotice(null);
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
            setWeeklyMinted(0);
            setWeeklyMintable(info.weeklyMintCap);
            setLimitsNotice(
              "Недельный прогресс не загрузился — показан полный лимит, данные обновятся при следующем заходе.",
            );
          })
          .catch(() => {
            setWeeklyMintCap(EXCHANGE_DIAMONDS_WEEKLY_CAP);
            setWeeklyMinted(0);
            setWeeklyMintable(EXCHANGE_DIAMONDS_WEEKLY_CAP);
            setLimitsNotice("Обмен временно недоступен. Обнови страницу.");
          });
      });
  }, [token]);

  useEffect(() => {
    if (!active) return;
    refreshLimits();
    void fetchLootStatus(token)
      .then(setLootStatus)
      .catch(() => {
        /* optional */
      });
  }, [active, refreshLimits, token]);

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
    if (!canExchange || busy || pendingTaps > 0) return;
    setBusy(true);
    setError(null);
    try {
      if (beforeSpend) {
        const drained = await beforeSpend();
        if (!drained) {
          setError(
            "Не удалось синхронизировать клики. Вернись в кузницу или подожди.",
          );
          return;
        }
      }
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
        setError(spendErrorMessage(key));
      }
    } finally {
      setBusy(false);
    }
  }, [beforeSpend, busy, canExchange, count, onProfile, pendingTaps, refreshLimits, token]);

  const setDiamonds = (next: number) => {
    if (maxDiamonds <= 0) return;
    setSliderValue(Math.min(maxDiamonds, Math.max(1, next)));
  };

  return (
    <div className="rewards-screen">
      <header className="rewards-screen__head">
        <h2 className="rewards-screen__club-title">Лавка призов</h2>
        <p className="screen-sub">
          Монеты → бриллианты → колесо и кейсы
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

        {limitsNotice && (
          <p className="muted small">{limitsNotice}</p>
        )}
        {pendingTaps > 0 && (
          <p className="muted small">
            Сначала докликиваем очередь с кузницы ({pendingTaps})…
          </p>
        )}
        {error && <p className="error small">{error}</p>}

        <button
          type="button"
          className="btn-primary rewards-exchange__btn"
          disabled={!canExchange || busy || pendingTaps > 0}
          onClick={() => void onExchange()}
        >
          {pendingTaps > 0
            ? "Синхронизация кликов…"
            : canExchange
              ? "Забрать бриллианты"
              : !limitsReady
                ? "Загрузка лимитов…"
                : weeklyMintable === 0
                  ? "Лимит недели исчерпан"
                  : `Минимум ${coinsPerDiamond.toLocaleString("ru-RU")} монет`}
        </button>
      </section>

      <section className="rewards-loot-step">
        <p className="rewards-step">Шаг 2</p>
        <h3 className="rewards-exchange__title">Колесо и кейсы</h3>
        <p className="screen-sub rewards-loot-step__sub">
          Крути колесо и открывай коробки за бриллианты.
        </p>
        <LootPlayPanel
          token={token}
          diamonds={diamondsBalance}
          status={lootStatus}
          pendingTaps={pendingTaps}
          beforeSpend={beforeSpend}
          onStatus={setLootStatus}
          onProfile={onProfile}
        />
      </section>
    </div>
  );
}
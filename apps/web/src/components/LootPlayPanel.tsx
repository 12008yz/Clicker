import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  LootOpenCaseResponse,
  LootReward,
  LootSpinResponse,
  LootStatusResponse,
} from "@tapforge/shared";
import {
  buildCaseRouletteSequence,
  LOOT_CASE_STANDARD_COST_COINS,
  LOOT_CASE_STANDARD_ID,
  LOOT_CASE_WELCOME_ID,
  LOOT_CASE_ROULETTE_STUBS,
  LOOT_STANDARD_CASE_TIERS,
  LOOT_WELCOME_CASE_TIERS,
  LOOT_WHEEL_COST_COINS,
  wheelSegmentIndex,
} from "@tapforge/shared";
import { openLootCase, spinLootWheel } from "../api";
import { CaseOpenRoulette } from "./CaseOpenRoulette";
import { FortuneWheel, type WheelSpinRequest } from "./FortuneWheel";
import { LootPrizeReveal } from "./LootPrizeReveal";
import { LootCaseCard } from "./LootCaseCard";
import { GoldPriceInline } from "./GoldPriceInline";
import { LootRewardGlyph } from "./LootRewardGlyph";
import { formatApiError } from "../lib/apiErrors";
import { stopAllSfx } from "../lib/sfx";
import {
  balanceAfterBet,
  balanceAfterFee,
  lootRewardCoins,
} from "../lib/spendCoins";
import "./LootPlayPanel.css";

type Props = {
  token: string;
  coinsBalance: bigint;
  /** Актуальный баланс после await (синхронизация кликов). */
  readProfileCoins?: () => bigint;
  status: LootStatusResponse | null;
  pendingTaps?: number;
  beforeSpend?: () => Promise<boolean>;
  onStatus: (next: LootStatusResponse) => void;
  onProfile: (patch: { coins: string }) => void;
};

function formatGold(n: number | bigint): string {
  return Number(n).toLocaleString("ru-RU");
}

function uniqueDrops(rewards: LootReward[]): LootReward[] {
  const seen = new Set<string>();
  const out: LootReward[] = [];
  for (const r of rewards) {
    if (seen.has(r.title)) continue;
    seen.add(r.title);
    out.push(r);
  }
  return out;
}

function lootErrorMessage(key: string): string {
  if (key === "insufficient_coins") return "Не хватает золота";
  if (key === "welcome_already_claimed") {
    return "Стартовый сундук уже открыт сегодня — загляни завтра.";
  }
  return formatApiError(key);
}

export function LootPlayPanel({
  token,
  coinsBalance,
  readProfileCoins,
  status,
  pendingTaps = 0,
  beforeSpend,
  onStatus,
  onProfile,
}: Props) {
  const [wheelBusy, setWheelBusy] = useState(false);
  const [caseBusy, setCaseBusy] = useState(false);
  const [openingCase, setOpeningCase] = useState<
    typeof LOOT_CASE_WELCOME_ID | typeof LOOT_CASE_STANDARD_ID | null
  >(null);
  const [wheelError, setWheelError] = useState<string | null>(null);
  const [caseError, setCaseError] = useState<string | null>(null);
  const [wheelPrizeReveal, setWheelPrizeReveal] = useState<LootReward | null>(
    null,
  );
  const wheelRevealTimerRef = useRef<number | null>(null);
  const [caseReward, setCaseReward] = useState<LootReward | null>(null);
  const [wheelIndex, setWheelIndex] = useState<number | null>(null);
  const [wheelSpinRequest, setWheelSpinRequest] =
    useState<WheelSpinRequest | null>(null);
  const pendingWheelRef = useRef<LootSpinResponse | null>(null);
  const [openedCase, setOpenedCase] = useState<string | null>(null);
  const [caseRoulette, setCaseRoulette] = useState<{
    items: LootReward[];
    winIndex: number;
  } | null>(null);
  const [casePrizeReveal, setCasePrizeReveal] = useState<LootReward | null>(
    null,
  );
  const pendingCaseRef = useRef<LootOpenCaseResponse | null>(null);

  const welcomeDrops = useMemo(
    () =>
      uniqueDrops([
        ...LOOT_WELCOME_CASE_TIERS.map((t) => t.reward),
        ...LOOT_CASE_ROULETTE_STUBS,
      ]),
    [],
  );
  const standardDrops = useMemo(
    () =>
      uniqueDrops([
        ...LOOT_STANDARD_CASE_TIERS.map((t) => t.reward),
        ...LOOT_CASE_ROULETTE_STUBS,
      ]),
    [],
  );

  const standardCost =
    status?.standardCaseCostCoins ?? LOOT_CASE_STANDARD_COST_COINS;
  const wheelCost = status?.wheelCostCoins ?? LOOT_WHEEL_COST_COINS;

  const currentCoins = useCallback(
    () => readProfileCoins?.() ?? coinsBalance,
    [coinsBalance, readProfileCoins],
  );

  const patchStatus = useCallback(
    (welcomeCaseAvailable: boolean) => {
      onStatus({
        welcomeCaseAvailable,
        wheelCostCoins: wheelCost,
        standardCaseCostCoins: standardCost,
        wheelSegmentIds: status?.wheelSegmentIds ?? [],
      });
    },
    [onStatus, standardCost, status?.wheelSegmentIds, wheelCost],
  );

  const finishCaseOpen = useCallback(() => {
    const pending = pendingCaseRef.current;
    if (!pending) return;
    setCaseReward(pending.reward);
    setOpenedCase(pending.caseId);
    onProfile({ coins: pending.profile.coins });
    patchStatus(pending.welcomeCaseAvailable);
    pendingCaseRef.current = null;
    setCaseRoulette(null);
    setCasePrizeReveal(pending.reward);
  }, [onProfile, patchStatus]);

  const closeCasePrizeReveal = useCallback(() => {
    setCasePrizeReveal(null);
    setCaseBusy(false);
    setOpeningCase(null);
  }, []);

  const closeWheelPrizeReveal = useCallback(() => {
    setWheelPrizeReveal(null);
  }, []);

  useEffect(() => {
    return () => {
      if (wheelRevealTimerRef.current != null) {
        window.clearTimeout(wheelRevealTimerRef.current);
      }
    };
  }, []);

  const onWheelSettled = useCallback(() => {
    const res = pendingWheelRef.current;
    if (!res) return;
    onProfile({ coins: res.profile.coins });
    patchStatus(res.welcomeCaseAvailable);
    pendingWheelRef.current = null;
    setWheelSpinRequest(null);
    setWheelBusy(false);

    if (wheelRevealTimerRef.current != null) {
      window.clearTimeout(wheelRevealTimerRef.current);
    }
    wheelRevealTimerRef.current = window.setTimeout(() => {
      setWheelPrizeReveal(res.reward);
      wheelRevealTimerRef.current = null;
    }, 520);
  }, [onProfile, patchStatus]);

  const onWheel = useCallback(async () => {
    if (
      wheelBusy ||
      wheelSpinRequest != null ||
      pendingTaps > 0 ||
      coinsBalance < BigInt(wheelCost)
    ) {
      return;
    }
    setWheelBusy(true);
    setWheelError(null);
    setWheelPrizeReveal(null);
    setWheelSpinRequest(null);
    stopAllSfx();
    if (wheelRevealTimerRef.current != null) {
      window.clearTimeout(wheelRevealTimerRef.current);
      wheelRevealTimerRef.current = null;
    }
    const fee = BigInt(wheelCost);
    let revertBalance: bigint | null = null;
    try {
      if (beforeSpend) {
        const drained = await beforeSpend();
        if (!drained) {
          setWheelError(
            "Не удалось синхронизировать клики. Вернись на главную или подожди.",
          );
          setWheelBusy(false);
          return;
        }
      }
      const balanceBefore = currentCoins();
      revertBalance = balanceBefore;
      onProfile({ coins: balanceAfterFee(balanceBefore, fee) });
      const res = await spinLootWheel(token);
      const idx = wheelSegmentIndex(res.segmentId);
      pendingWheelRef.current = res;
      onProfile({
        coins: balanceAfterBet(res.profile.coins, lootRewardCoins(res.reward)),
      });
      setWheelIndex(idx >= 0 ? idx : 0);
      setWheelSpinRequest({ index: idx >= 0 ? idx : 0, nonce: Date.now() });
    } catch (e) {
      if (revertBalance != null) {
        onProfile({ coins: revertBalance.toString() });
      }
      const key = e instanceof Error ? e.message : "loot_failed";
      setWheelError(lootErrorMessage(key));
      pendingWheelRef.current = null;
      setWheelBusy(false);
    }
  }, [
    beforeSpend,
    coinsBalance,
    currentCoins,
    onProfile,
    pendingTaps,
    token,
    wheelBusy,
    wheelCost,
    wheelSpinRequest,
  ]);

  const onCase = useCallback(
    async (caseId: typeof LOOT_CASE_WELCOME_ID | typeof LOOT_CASE_STANDARD_ID) => {
      if (caseBusy || pendingTaps > 0) return;
      if (
        standardCost > 0 &&
        caseId === LOOT_CASE_STANDARD_ID &&
        coinsBalance < BigInt(standardCost)
      ) {
        setCaseError("Не хватает золота");
        return;
      }
      setCaseBusy(true);
      stopAllSfx();
      setOpeningCase(caseId);
      setCaseError(null);
      setCaseReward(null);
      setOpenedCase(null);
      setCaseRoulette(null);
      setCasePrizeReveal(null);
      pendingCaseRef.current = null;
      const caseFee =
        caseId === LOOT_CASE_STANDARD_ID && standardCost > 0
          ? BigInt(standardCost)
          : 0n;
      let revertBalance: bigint | null = null;
      try {
        if (beforeSpend) {
          const drained = await beforeSpend();
          if (!drained) {
            setCaseError(
              "Не удалось синхронизировать клики. Вернись на главную или подожди.",
            );
            setCaseBusy(false);
            setOpeningCase(null);
            return;
          }
        }
        const balanceBefore = currentCoins();
        revertBalance = balanceBefore;
        onProfile({ coins: balanceAfterFee(balanceBefore, caseFee) });
        const res = await openLootCase(token, caseId);
        pendingCaseRef.current = res;
        onProfile({
          coins: balanceAfterBet(res.profile.coins, lootRewardCoins(res.reward)),
        });
        const sequence = buildCaseRouletteSequence(caseId, res.reward, () =>
          Math.random(),
        );
        setCaseRoulette(sequence);
      } catch (e) {
        if (revertBalance != null) {
          onProfile({ coins: revertBalance.toString() });
        }
        const key = e instanceof Error ? e.message : "loot_failed";
        setCaseError(lootErrorMessage(key));
        setCaseBusy(false);
        setOpeningCase(null);
      }
    },
    [
      beforeSpend,
      caseBusy,
      coinsBalance,
      currentCoins,
      onProfile,
      pendingTaps,
      standardCost,
      token,
    ],
  );

  const welcomeFree = status == null ? true : status.welcomeCaseAvailable;
  const canAffordStandard =
    standardCost <= 0 || coinsBalance >= BigInt(standardCost);
  const canAffordWheel = coinsBalance >= BigInt(wheelCost);

  return (
    <div className="loot-play-stack">
      <section className="loot-play club-card" id="loot-wheel">
        <p className="rewards-step">Колесо</p>
        <h3 className="loot-play__title">Колесо фортуны</h3>
        <p className="muted small loot-play__lead">
          {formatGold(wheelCost)} золота за спин — призы или заявка на подарок.
        </p>
        <FortuneWheel
          highlightIndex={wheelIndex}
          spinRequest={wheelSpinRequest}
          onSettled={onWheelSettled}
        />
        {wheelError && <p className="error small">{wheelError}</p>}
        <button
          type="button"
          className="btn-primary loot-play__btn"
          disabled={
            wheelBusy || wheelSpinRequest != null || !canAffordWheel || pendingTaps > 0
          }
          onClick={() => void onWheel()}
        >
          {pendingTaps > 0
            ? "Синхронизация кликов…"
            : wheelSpinRequest != null
              ? "Крутим…"
              : wheelBusy
                ? "Ждём сервер…"
                : !canAffordWheel
                  ? "Не хватает золота"
                  : (
                      <>
                        Крутить ·{" "}
                        <GoldPriceInline text={formatGold(wheelCost)} />
                      </>
                    )}
        </button>
      </section>

      <section className="loot-play club-card" id="loot-cases">
        <p className="rewards-step">Кейсы</p>
        <h3 className="loot-play__title">Сундуки лавки</h3>
        <div className="loot-cases-grid">
          <LootCaseCard
            variant="welcome"
            title="Стартовый сундук"
            badge="welcome"
            priceLabel="Бесплатно · раз в день"
            drops={welcomeDrops}
            disabled={!welcomeFree || pendingTaps > 0}
            disabledReason={!welcomeFree ? "welcome_cooldown" : undefined}
            busy={caseBusy && openingCase === LOOT_CASE_WELCOME_ID}
            opened={openedCase === LOOT_CASE_WELCOME_ID && !welcomeFree}
            onOpen={() => void onCase(LOOT_CASE_WELCOME_ID)}
          />
          <LootCaseCard
            variant="standard"
            title="Клубный кейс"
            badge="premium"
            priceLabel={
              standardCost > 0 ? (
                <GoldPriceInline text={formatGold(standardCost)} />
              ) : (
                "Бесплатно"
              )
            }
            drops={standardDrops}
            disabled={!canAffordStandard || pendingTaps > 0}
            disabledReason={
              !canAffordStandard ? "insufficient_coins" : undefined
            }
            busy={caseBusy && openingCase === LOOT_CASE_STANDARD_ID}
            opened={openedCase === LOOT_CASE_STANDARD_ID}
            onOpen={() => void onCase(LOOT_CASE_STANDARD_ID)}
          />
        </div>
        {caseReward && !casePrizeReveal && !caseRoulette && (
          <LootRewardBanner reward={caseReward} />
        )}
        {caseError && <p className="error small">{caseError}</p>}
      </section>

      {caseRoulette && (
        <CaseOpenRoulette
          items={caseRoulette.items}
          winIndex={caseRoulette.winIndex}
          onSettled={finishCaseOpen}
        />
      )}
      {casePrizeReveal && (
        <LootPrizeReveal reward={casePrizeReveal} onClose={closeCasePrizeReveal} />
      )}
      {wheelPrizeReveal && (
        <LootPrizeReveal
          reward={wheelPrizeReveal}
          onClose={closeWheelPrizeReveal}
          sfxOnShow="wheelWin"
        />
      )}
    </div>
  );
}

function LootRewardBanner({ reward }: { reward: LootReward }) {
  return (
    <p className="loot-reward-banner" role="status">
      <span className="loot-reward-banner__emoji" aria-hidden>
        <LootRewardGlyph reward={reward} size="md" />
      </span>
      <span>
        <strong>{reward.title}</strong>
        {reward.kind === "voucher" && (
          <span className="muted small">
            {" "}
            — вывод в «Вывод» или в карточке приза
          </span>
        )}
      </span>
    </p>
  );
}
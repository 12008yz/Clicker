import { useCallback, useMemo, useRef, useState } from "react";
import type { LootOpenCaseResponse, LootReward, LootStatusResponse } from "@tapforge/shared";
import {
  buildCaseRouletteSequence,
  LOOT_CASE_STANDARD_COST_DIAMONDS,
  LOOT_CASE_STANDARD_ID,
  LOOT_CASE_WELCOME_ID,
  LOOT_CASE_ROULETTE_STUBS,
  LOOT_STANDARD_CASE_TIERS,
  LOOT_WELCOME_CASE_TIERS,
  LOOT_WHEEL_COST_DIAMONDS,
  wheelSegmentIndex,
} from "@tapforge/shared";
import { openLootCase, spinLootWheel } from "../api";
import { CaseOpenRoulette } from "./CaseOpenRoulette";
import { FortuneWheel } from "./FortuneWheel";
import { LootPrizeReveal } from "./LootPrizeReveal";
import { LootCaseCard } from "./LootCaseCard";
import "./LootPlayPanel.css";

type Props = {
  token: string;
  diamonds: bigint;
  status: LootStatusResponse | null;
  pendingTaps?: number;
  beforeSpend?: () => Promise<boolean>;
  onStatus: (next: LootStatusResponse) => void;
  onProfile: (patch: { coins: string; diamonds: string }) => void;
};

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
  if (key === "request_timeout") {
    return "Сервер долго не отвечает. Подожди и попробуй снова.";
  }
  if (key === "rate_limit_unavailable") {
    return "Сервер перегружен — подожди.";
  }
  return key === "insufficient_diamonds" ? "Не хватает" : key;
}

export function LootPlayPanel({
  token,
  diamonds,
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
  const [wheelReward, setWheelReward] = useState<LootReward | null>(null);
  const [caseReward, setCaseReward] = useState<LootReward | null>(null);
  const [wheelIndex, setWheelIndex] = useState<number | null>(null);
  const [wheelSpinning, setWheelSpinning] = useState(false);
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
    status?.standardCaseCostDiamonds ?? LOOT_CASE_STANDARD_COST_DIAMONDS;

  const patchStatus = useCallback(
    (welcomeCaseAvailable: boolean) => {
      onStatus({
        welcomeCaseAvailable,
        wheelCostDiamonds: status?.wheelCostDiamonds ?? LOOT_WHEEL_COST_DIAMONDS,
        standardCaseCostDiamonds: standardCost,
        wheelSegmentIds: status?.wheelSegmentIds ?? [],
      });
    },
    [onStatus, standardCost, status],
  );

  const finishCaseOpen = useCallback(() => {
    const pending = pendingCaseRef.current;
    if (!pending) return;
    setCaseReward(pending.reward);
    setOpenedCase(pending.caseId);
    onProfile({
      coins: pending.profile.coins,
      diamonds: pending.profile.diamonds,
    });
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

  const onWheel = useCallback(async () => {
    if (wheelBusy || pendingTaps > 0 || diamonds < BigInt(LOOT_WHEEL_COST_DIAMONDS)) return;
    setWheelBusy(true);
    setWheelError(null);
    setWheelReward(null);
    setWheelSpinning(true);
    try {
      if (beforeSpend) {
        const drained = await beforeSpend();
        if (!drained) {
          setWheelError(
            "Не удалось синхронизировать клики. Вернись в кузницу или подожди.",
          );
          setWheelBusy(false);
          return;
        }
      }
      const res = await spinLootWheel(token);
      const idx = wheelSegmentIndex(res.segmentId);
      window.setTimeout(() => {
        setWheelSpinning(false);
        setWheelIndex(idx >= 0 ? idx : 0);
        setWheelReward(res.reward);
        onProfile({
          coins: res.profile.coins,
          diamonds: res.profile.diamonds,
        });
        patchStatus(res.welcomeCaseAvailable);
        setWheelBusy(false);
      }, 3200);
    } catch (e) {
      setWheelSpinning(false);
      const key = e instanceof Error ? e.message : "loot_failed";
      setWheelError(lootErrorMessage(key));
      setWheelBusy(false);
    }
  }, [beforeSpend, diamonds, onProfile, patchStatus, pendingTaps, token, wheelBusy]);

  const onCase = useCallback(
    async (caseId: typeof LOOT_CASE_WELCOME_ID | typeof LOOT_CASE_STANDARD_ID) => {
      if (caseBusy || pendingTaps > 0) return;
      if (
        standardCost > 0 &&
        caseId === LOOT_CASE_STANDARD_ID &&
        diamonds < BigInt(standardCost)
      ) {
        setCaseError("Не хватает");
        return;
      }
      setCaseBusy(true);
      setOpeningCase(caseId);
      setCaseError(null);
      setCaseReward(null);
      setOpenedCase(null);
      setCaseRoulette(null);
      setCasePrizeReveal(null);
      pendingCaseRef.current = null;
      try {
        if (beforeSpend) {
          const drained = await beforeSpend();
          if (!drained) {
            setCaseError(
              "Не удалось синхронизировать клики. Вернись в кузницу или подожди.",
            );
            setCaseBusy(false);
            setOpeningCase(null);
            return;
          }
        }
        const res = await openLootCase(token, caseId);
        pendingCaseRef.current = res;
        const sequence = buildCaseRouletteSequence(caseId, res.reward, () =>
          Math.random(),
        );
        setCaseRoulette(sequence);
      } catch (e) {
        const key = e instanceof Error ? e.message : "loot_failed";
        if (key === "welcome_already_claimed") {
          setCaseError("Стартовый сундук уже открыт сегодня — загляни завтра.");
        } else if (key === "insufficient_diamonds") {
          setCaseError("Не хватает");
        } else {
          setCaseError(lootErrorMessage(key));
        }
        setCaseBusy(false);
        setOpeningCase(null);
      }
    },
    [beforeSpend, caseBusy, diamonds, pendingTaps, standardCost, token],
  );

  const welcomeFree = status == null ? true : status.welcomeCaseAvailable;
  const canAffordStandard =
    standardCost <= 0 || diamonds >= BigInt(standardCost);
  const canAffordWheel = diamonds >= BigInt(LOOT_WHEEL_COST_DIAMONDS);

  return (
    <div className="loot-play-stack">
      <section className="loot-play club-card" id="loot-wheel">
        <p className="rewards-step">Колесо</p>
        <h3 className="loot-play__title">Колесо фортуны</h3>
        <p className="muted small loot-play__lead">
          {LOOT_WHEEL_COST_DIAMONDS} 💎 за спин — монеты или редкая заявка на
          приз.
        </p>
        <FortuneWheel highlightIndex={wheelIndex} spinning={wheelSpinning} />
        {wheelReward && !wheelSpinning && (
          <LootRewardBanner reward={wheelReward} />
        )}
        {wheelError && <p className="error small">{wheelError}</p>}
        <button
          type="button"
          className="btn-primary loot-play__btn"
          disabled={wheelBusy || wheelSpinning || !canAffordWheel || pendingTaps > 0}
          onClick={() => void onWheel()}
        >
          {pendingTaps > 0
            ? "Синхронизация кликов…"
            : wheelSpinning
              ? "Крутим…"
              : !canAffordWheel
                ? "Не хватает"
                : `Крутить · ${LOOT_WHEEL_COST_DIAMONDS} 💎`}
        </button>
      </section>

      <section className="loot-play club-card" id="loot-cases">
        <p className="rewards-step">Кейсы</p>
        <h3 className="loot-play__title">Сундуки лавки</h3>
        <p className="muted small loot-play__lead">
          Стартовый — раз в сутки. Клубный — {LOOT_CASE_STANDARD_COST_DIAMONDS}{" "}
          💎 за открытие.
        </p>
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
              LOOT_CASE_STANDARD_COST_DIAMONDS > 0
                ? `${LOOT_CASE_STANDARD_COST_DIAMONDS} 💎`
                : "Бесплатно"
            }
            drops={standardDrops}
            disabled={!canAffordStandard || pendingTaps > 0}
            disabledReason={
              !canAffordStandard ? "insufficient_diamonds" : undefined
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
    </div>
  );
}

function LootRewardBanner({ reward }: { reward: LootReward }) {
  return (
    <p className="loot-reward-banner" role="status">
      <span className="loot-reward-banner__emoji" aria-hidden>
        {reward.emoji}
      </span>
      <span>
        <strong>{reward.title}</strong>
        {reward.kind === "voucher" && (
          <span className="muted small"> — заявка в очередь, без авто-выдачи</span>
        )}
      </span>
    </p>
  );
}
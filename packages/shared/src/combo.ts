/** Пауза между успешными /game/click — сброс и старт новой серии. */
export const COMBO_GAP_RESET_MS = 1_750;

/** Быстрее этого — не наращиваем streak (пачки допустимы, сверхчастые — нет). */
export const COMBO_MIN_REQUEST_GAP_MS = 334;

/** Верх коридора = сброс: дольше дырки combo обнуляется, а не «висит». */
export const COMBO_MAX_REQUEST_GAP_MS = COMBO_GAP_RESET_MS;

/** Серия при которой достигается COMBO_MAX_MULT (≈ 1 энергия за успешный тап). */
export const COMBO_PEAK_STREAK = 920;

export const COMBO_MAX_MULT = 10.0;

/** Сколько интервалов в истории перед проверкой «машинной» сетки. */
export const COMBO_MACHINE_MIN_SAMPLES = 8;

/** CV = stdev/mean; ниже — слишком ровная сетка (только явный автоклик). */
export const COMBO_MACHINE_MAX_CV = 0.02;

/** Anomaly hits до fraud_suspect; сбрасываются при чистой игре (см. API). */
export const COMBO_FRAUD_HIT_THRESHOLD = 24;

/** Ступени: длинный разгон до ×10 на ~920 ударах подряд. */
export const COMBO_TIERS = [
  { tier: 0, minStreak: 0, mult: 1.0 },
  { tier: 1, minStreak: 55, mult: 1.3 },
  { tier: 2, minStreak: 130, mult: 1.7 },
  { tier: 3, minStreak: 215, mult: 2.2 },
  { tier: 4, minStreak: 325, mult: 2.9 },
  { tier: 5, minStreak: 455, mult: 3.6 },
  { tier: 6, minStreak: 585, mult: 4.6 },
  { tier: 7, minStreak: 690, mult: 5.8 },
  { tier: 8, minStreak: 790, mult: 7.2 },
  { tier: 9, minStreak: 865, mult: 8.6 },
  { tier: 10, minStreak: COMBO_PEAK_STREAK, mult: COMBO_MAX_MULT },
] as const;

export type ComboTier = (typeof COMBO_TIERS)[number]["tier"];

export function comboMultForStreak(streak: number): number {
  let mult = 1.0;
  for (const row of COMBO_TIERS) {
    if (streak >= row.minStreak) mult = row.mult;
  }
  return Math.min(COMBO_MAX_MULT, mult);
}

/** Плавный множитель для UI между ступенями (сервер по-прежнему использует tier mult). */
export function comboMomentumMult(streak: number): number {
  if (streak <= 0) return 1;
  const rows = COMBO_TIERS;
  for (let i = 1; i < rows.length; i++) {
    const cur = rows[i]!;
    if (streak < cur.minStreak) {
      const prev = rows[i - 1]!;
      const span = cur.minStreak - prev.minStreak;
      if (span <= 0) return prev.mult;
      const t = (streak - prev.minStreak) / span;
      return prev.mult + (cur.mult - prev.mult) * Math.min(1, Math.max(0, t));
    }
  }
  return COMBO_MAX_MULT;
}

export type ComboAdvanceState = {
  streak: number;
  recentIntervalsMs: number[];
  lastRequestAtMs: number | null;
  machineAnomaly: boolean;
};

export function advanceComboStateBatch(
  base: Omit<ComboClickInput, "clickAccepted">,
  acceptedCount: number,
): ComboClickResult {
  if (acceptedCount <= 0) {
    return advanceComboState({ ...base, clickAccepted: false });
  }
  let r = advanceComboState({ ...base, clickAccepted: true });
  for (let i = 1; i < acceptedCount; i++) {
    if (r.machineAnomaly) break;
    r = advanceComboState({
      streak: r.streak,
      lastRequestAtMs: r.lastRequestAtMs,
      recentIntervalsMs: r.recentIntervalsMs,
      nowMs: base.nowMs,
      clickAccepted: true,
    });
  }
  return r;
}

export function comboStateFromStreak(streak: number): {
  streak: number;
  tier: ComboTier;
  mult: number;
} {
  return {
    streak,
    tier: comboTierForStreak(streak),
    mult: comboMultForStreak(streak),
  };
}

/** Для /me и чтений: серия сброшена, если давно не было POST /game/click. */
export function comboStateEffective(
  streak: number,
  lastClickRequestAtMs: number | null | undefined,
  nowMs = Date.now(),
): { streak: number; tier: ComboTier; mult: number } {
  if (streak <= 0) return comboStateFromStreak(0);
  if (lastClickRequestAtMs == null) return comboStateFromStreak(0);
  if (nowMs - lastClickRequestAtMs > COMBO_GAP_RESET_MS) {
    return comboStateFromStreak(0);
  }
  return comboStateFromStreak(streak);
}

export function comboTierForStreak(streak: number): ComboTier {
  let tier: ComboTier = 0;
  for (const row of COMBO_TIERS) {
    if (streak >= row.minStreak) tier = row.tier;
  }
  return tier;
}

function coefficientOfVariation(samples: number[]): number {
  if (samples.length < 2) return 1;
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  if (mean <= 0) return 1;
  const variance =
    samples.reduce((acc, x) => acc + (x - mean) ** 2, 0) / samples.length;
  return Math.sqrt(variance) / mean;
}

/** Средний интервал ниже — типичные пачки тапов в Mini App, не автокликер. */
export const COMBO_MACHINE_MIN_MEAN_GAP_MS = 520;

export function isMachineLikeIntervalGrid(intervalsMs: number[]): boolean {
  if (intervalsMs.length < COMBO_MACHINE_MIN_SAMPLES) return false;
  const tail = intervalsMs.slice(-COMBO_MACHINE_MIN_SAMPLES);
  const mean = tail.reduce((a, b) => a + b, 0) / tail.length;
  if (mean < COMBO_MACHINE_MIN_MEAN_GAP_MS) return false;
  const cv = coefficientOfVariation(tail);
  return cv < COMBO_MACHINE_MAX_CV;
}

export type ComboClickInput = {
  streak: number;
  lastRequestAtMs: number | null;
  recentIntervalsMs: number[];
  nowMs: number;
  /** Хотя бы один клик прошёл (allowed > 0). */
  clickAccepted: boolean;
  /**
   * false — не пишем интервал в античит (пачки тапов в одном POST).
   * Иначе ровный темп «тап → ответ» при ручной игре даёт ложные срабатывания.
   */
  recordIntervalForAntibot?: boolean;
};

export type ComboClickResult = {
  streak: number;
  tier: ComboTier;
  mult: number;
  machineAnomaly: boolean;
  recentIntervalsMs: number[];
  lastRequestAtMs: number;
};

/**
 * Обновляет combo только по серверному времени между POST /game/click.
 * Timestamps с клиента не используются.
 */
export function advanceComboState(input: ComboClickInput): ComboClickResult {
  const { nowMs, clickAccepted } = input;
  let streak = input.streak;
  let recent = [...input.recentIntervalsMs];
  let machineAnomaly = false;

  const prevAt = input.lastRequestAtMs;

  if (!clickAccepted) {
    return {
      streak,
      tier: comboTierForStreak(streak),
      mult: comboMultForStreak(streak),
      machineAnomaly: false,
      recentIntervalsMs: recent,
      lastRequestAtMs: prevAt ?? nowMs,
    };
  }

  if (prevAt == null) {
    streak = 1;
  } else {
    const gap = nowMs - prevAt;
    if (gap > COMBO_GAP_RESET_MS) {
      streak = 1;
      recent = [];
    } else {
      if (
        gap >= COMBO_MIN_REQUEST_GAP_MS &&
        gap <= COMBO_MAX_REQUEST_GAP_MS
      ) {
        const trackAntibot = input.recordIntervalForAntibot !== false;
        if (trackAntibot) {
          recent = [...recent, gap].slice(-COMBO_MACHINE_MIN_SAMPLES);
          if (isMachineLikeIntervalGrid(recent)) {
            machineAnomaly = true;
            streak = 0;
            recent = [];
          } else {
            streak += 1;
          }
        } else {
          streak += 1;
        }
      } else if (gap < COMBO_MIN_REQUEST_GAP_MS) {
        /** Пачки тапов — рост серии без сброса, но без записи «ровной» сетки. */
        streak += 1;
      }
    }
  }

  const tier = comboTierForStreak(streak);
  const mult = comboMultForStreak(streak);

  return {
    streak,
    tier,
    mult,
    machineAnomaly,
    recentIntervalsMs: recent,
    lastRequestAtMs: nowMs,
  };
}

export function parseComboIntervals(raw: string | null | undefined): number[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
    .slice(-COMBO_MACHINE_MIN_SAMPLES);
}

export function serializeComboIntervals(intervals: number[]): string {
  return intervals.slice(-COMBO_MACHINE_MIN_SAMPLES).join(",");
}
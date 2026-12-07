import { pickWeighted } from "./loot.js";

export const SLOT_SPIN_COST_COINS = 25;
export const SLOT_COLS = 3;
export const SLOT_ROWS = 3;

/** Символы — «части» кузнеца TapForge + wild и scatter-бонус. */
export type SlotSymbolId =
  | "helm"
  | "hammer"
  | "anvil"
  | "gloves"
  | "ingot"
  | "wild"
  | "bonus";

export type SlotSymbolMeta = {
  id: SlotSymbolId;
  title: string;
  /** Подпись в таблице выплат */
  shortLabel: string;
};

export const SLOT_SYMBOLS: SlotSymbolMeta[] = [
  { id: "helm", title: "Шлем кузнеца", shortLabel: "Шлем" },
  { id: "hammer", title: "Молот", shortLabel: "Молот" },
  { id: "anvil", title: "Наковальня", shortLabel: "Наковальня" },
  { id: "gloves", title: "Рукавицы", shortLabel: "Рукавицы" },
  { id: "ingot", title: "Золотой слиток", shortLabel: "Слиток" },
  { id: "wild", title: "Огонь горна", shortLabel: "Wild" },
  { id: "bonus", title: "Звезда удачи", shortLabel: "Бонус" },
];

const SLOT_SYMBOL_WEIGHTS: { id: SlotSymbolId; weight: number }[] = [
  { id: "helm", weight: 22 },
  { id: "hammer", weight: 18 },
  { id: "anvil", weight: 14 },
  { id: "gloves", weight: 20 },
  { id: "ingot", weight: 8 },
  { id: "wild", weight: 4 },
  { id: "bonus", weight: 6 },
];

/** Множитель ставки за линию из трёх одинаковых (без учёта других линий). */
export const SLOT_LINE_PAYOUTS: Record<
  Exclude<SlotSymbolId, "bonus">,
  number
> = {
  helm: 5,
  hammer: 8,
  gloves: 6,
  anvil: 12,
  ingot: 25,
  wild: 50,
};

export type SlotGrid = SlotSymbolId[][];

export function rollSlotGrid(rnd: () => number = Math.random): SlotGrid {
  const grid: SlotGrid = [];
  for (let c = 0; c < SLOT_COLS; c++) {
    const col: SlotSymbolId[] = [];
    for (let r = 0; r < SLOT_ROWS; r++) {
      col.push(pickWeighted(SLOT_SYMBOL_WEIGHTS, rnd).id);
    }
    grid.push(col);
  }
  return grid;
}

/** Линия из трёх с подстановкой wild; bonus на линии линию не даёт. */
export function slotLineMatch(cells: SlotSymbolId[]): SlotSymbolId | null {
  if (cells.some((c) => c === "bonus")) return null;
  const nonWild = cells.filter((c) => c !== "wild");
  if (nonWild.length === 0) return "wild";
  const base = nonWild[0]!;
  if (!nonWild.every((c) => c === base)) return null;
  if (!cells.every((c) => c === "wild" || c === base)) return null;
  return base;
}

export type SlotLineWin = {
  row: number;
  symbol: Exclude<SlotSymbolId, "bonus">;
  multiplier: number;
};

export type SlotEvaluation = {
  lineWins: SlotLineWin[];
  scatterCount: number;
  bonusTriggered: boolean;
  lineMultiplier: number;
  scatterMultiplier: number;
  totalMultiplier: number;
};

export function evaluateSlotGrid(grid: SlotGrid): SlotEvaluation {
  const lineWins: SlotLineWin[] = [];
  for (let row = 0; row < SLOT_ROWS; row++) {
    const cells = [grid[0]![row]!, grid[1]![row]!, grid[2]![row]!];
    const sym = slotLineMatch(cells);
    if (sym == null || sym === "bonus") continue;
    const multiplier = SLOT_LINE_PAYOUTS[sym];
    lineWins.push({ row, symbol: sym, multiplier });
  }

  let scatterCount = 0;
  for (let c = 0; c < SLOT_COLS; c++) {
    for (let r = 0; r < SLOT_ROWS; r++) {
      if (grid[c]![r] === "bonus") scatterCount++;
    }
  }

  const bonusTriggered = scatterCount >= 3;
  let scatterMultiplier = 0;
  if (scatterCount >= 3) {
    scatterMultiplier = 10 + (scatterCount - 3) * 5;
  }

  const lineMultiplier = lineWins.reduce((s, w) => s + w.multiplier, 0);
  const totalMultiplier = lineMultiplier + scatterMultiplier;

  return {
    lineWins,
    scatterCount,
    bonusTriggered,
    lineMultiplier,
    scatterMultiplier,
    totalMultiplier,
  };
}

/** Доп. золото в бонус-раунде (выбор сундука), в монетах. */
const SLOT_BONUS_PICK_POOL: { coins: number; weight: number }[] = [
  { coins: 40, weight: 28 },
  { coins: 65, weight: 24 },
  { coins: 95, weight: 18 },
  { coins: 130, weight: 14 },
  { coins: 180, weight: 10 },
  { coins: 250, weight: 6 },
];

export function rollSlotBonusPickCoins(rnd: () => number = Math.random): number {
  return pickWeighted(SLOT_BONUS_PICK_POOL, rnd).coins;
}

export type SlotSpinResult = {
  grid: SlotGrid;
  evaluation: SlotEvaluation;
  betCoins: number;
  /** bet * totalMultiplier */
  lineAndScatterCoins: number;
  bonusPickCoins: number;
  coinsWon: number;
};

export function resolveSlotSpin(
  grid: SlotGrid,
  betCoins: number = SLOT_SPIN_COST_COINS,
  rnd: () => number = Math.random,
): SlotSpinResult {
  const evaluation = evaluateSlotGrid(grid);
  const lineAndScatterCoins = betCoins * evaluation.totalMultiplier;
  const bonusPickCoins = evaluation.bonusTriggered
    ? rollSlotBonusPickCoins(rnd)
    : 0;
  const coinsWon = lineAndScatterCoins + bonusPickCoins;
  return {
    grid,
    evaluation,
    betCoins,
    lineAndScatterCoins,
    bonusPickCoins,
    coinsWon,
  };
}

export function spinSlot(rnd: () => number = Math.random): SlotSpinResult {
  return resolveSlotSpin(rollSlotGrid(rnd), SLOT_SPIN_COST_COINS, rnd);
}

export type SlotSpinResponse = {
  grid: SlotGrid;
  lineWins: SlotLineWin[];
  scatterCount: number;
  bonusTriggered: boolean;
  betCoins: number;
  coinsWon: number;
  lineAndScatterCoins: number;
  bonusPickCoins: number;
  coinsSpent: number;
  welcomeCaseAvailable: boolean;
  profile: {
    coins: string;
    diamonds: string;
    level: number;
    xp: string;
    energy: number;
    energyMax: number;
    lastActiveAt: string | null;
    lastSyncAt: string | null;
  };
};
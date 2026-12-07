export const QUESTS_PER_DAY = 3;

export type QuestKind =
  | "clicks"
  | "coins_earned"
  | "max_combo_tier"
  | "sync_count";

export type QuestTemplate = {
  id: string;
  title: string;
  description: string;
  kind: QuestKind;
  target: number;
  rewardCoins: number;
  rewardQuestPoints: number;
};

/** Базовые 3 квеста на день (v1). */
export const DAILY_QUEST_TEMPLATES: QuestTemplate[] = [
  {
    id: "tap_100",
    title: "Горячая серия",
    description: "Сделай 100 быстрых ставок на главной",
    kind: "clicks",
    target: 100,
    rewardCoins: 90,
    rewardQuestPoints: 10,
  },
  {
    id: "earn_250",
    title: "Добыча за смену",
    description: "Собери 250 монет быстрыми ставками",
    kind: "coins_earned",
    target: 250,
    rewardCoins: 120,
    rewardQuestPoints: 15,
  },
  {
    id: "combo_warmup",
    title: "Разогрев",
    description: "Достигни combo tier 1 (серия 55, от ×1.3)",
    kind: "max_combo_tier",
    target: 1,
    rewardCoins: 72,
    rewardQuestPoints: 12,
  },
];

export function questTemplatesForDay(_gameDateKey: string): QuestTemplate[] {
  return DAILY_QUEST_TEMPLATES.slice(0, QUESTS_PER_DAY);
}

export function questTemplateById(id: string): QuestTemplate | undefined {
  return DAILY_QUEST_TEMPLATES.find((t) => t.id === id);
}

export type QuestTodayItem = {
  templateId: string;
  title: string;
  description: string;
  kind: QuestKind;
  target: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
  rewardCoins: number;
  rewardQuestPoints: number;
};

export type QuestsTodayResponse = {
  gameDate: string;
  quests: QuestTodayItem[];
  dailyLogin: boolean;
  questPointsToday: number;
};

export type QuestClaimResponse = {
  templateId: string;
  rewardCoins: string;
  rewardQuestPoints: number;
  questPointsToday: number;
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

export type CosmeticItem = {
  id: string;
  title: string;
  description: string;
  kind: string;
  owned: boolean;
  equipped: boolean;
};
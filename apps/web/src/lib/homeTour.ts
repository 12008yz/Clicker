const STORAGE_PREFIX = "tapforge:home-tour:v1:";

/** true — для отладки (тур каждый раз). В проде — false. */
export const HOME_TOUR_EVERY_VISIT = false;

export type HomeTourSpotlightStep = {
  kind: "spotlight";
  target: string;
  title: string;
  body: string;
  placement?: "top" | "bottom";
  /** Доп. сдвиг `.app-main` по вертикали (px): + вниз, − вверх */
  mainScrollNudge?: number;
  scrollBlock?: ScrollLogicalPosition;
  /** Жёлтая рамка вокруг «дырки» (по умолчанию вкл.) */
  showRing?: boolean;
  /** Расширение подсветки за пределы элемента (px). Для шапки — 0. */
  spotOutset?: number;
};

export type HomeTourStep =
  | { kind: "welcome" }
  | HomeTourSpotlightStep
  | { kind: "finish" };

export const HOME_TOUR_STEPS: HomeTourStep[] = [
  { kind: "welcome" },
  {
    kind: "spotlight",
    target: "wallet",
    title: "Золото в шапке",
    body: "Баланс на виду. «Пополнить» — золото за Stars. «Вывод» — только подарки и NFT, не монеты.",
    placement: "bottom",
    showRing: false,
    spotOutset: 0,
  },
  {
    kind: "spotlight",
    target: "tap",
    title: "Быстрая игра",
    body: "Жми «Играть» — копишь золото. Серия тапов даёт комбо и больше награды.",
    placement: "top",
    scrollBlock: "center",
    mainScrollNudge: 40,
  },
  {
    kind: "spotlight",
    target: "quests",
    title: "Задания",
    body: "Ежедневные квесты — дополнительное золото. Заглядывай сюда после тапов.",
    placement: "top",
    scrollBlock: "center",
    mainScrollNudge: 80,
  },
  {
    kind: "spotlight",
    target: "lobby",
    title: "Зал игр",
    body: "Отсюда — в слоты и подсказки, где кейсы и рулетка.",
    placement: "bottom",
    scrollBlock: "start",
  },
  {
    kind: "spotlight",
    target: "nav-rewards",
    title: "Лавка",
    body: "Ежедневный сундук, колесо и кейсы — во вкладке «Лавка» внизу.",
    placement: "top",
  },
  {
    kind: "spotlight",
    target: "nav-slots",
    title: "Слоты",
    body: "Отдельный зал с автоматами. Первая игра — «Кузнец».",
    placement: "top",
  },
  { kind: "finish" },
];

export function homeTourStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

export function isHomeTourCompleted(userId: string): boolean {
  if (HOME_TOUR_EVERY_VISIT) return false;
  try {
    return localStorage.getItem(homeTourStorageKey(userId)) === "1";
  } catch {
    return true;
  }
}

export function markHomeTourCompleted(userId: string): void {
  if (HOME_TOUR_EVERY_VISIT) return;
  try {
    localStorage.setItem(homeTourStorageKey(userId), "1");
  } catch {
    /* private mode */
  }
}
/** Русские подписи рангов — единый источник для HUD и профиля. */
export function rankLabel(tier: string): string {
  const map: Record<string, string> = {
    Bronze: "Бронза",
    Silver: "Серебро",
    Steel: "Сталь",
    Gold: "Золото",
    Platinum: "Платина",
    Mythril: "Мифрил",
    Epic: "Эпик",
    Legend: "Легенда",
    "Forge Master": "Мастер кузни",
  };
  return map[tier] ?? tier;
}
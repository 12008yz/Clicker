import type { EquippedCosmeticView } from "@tapforge/shared";

export function equippedCosmeticByKind(
  list: EquippedCosmeticView[] | undefined,
  kind: "frame" | "title",
): EquippedCosmeticView | null {
  return list?.find((c) => c.kind === kind) ?? null;
}

/** Короткая подпись в топе: «Подмастерье» вместо «Титул: Подмастерье». */
export function cosmeticLabelShort(label: string): string {
  const trimmed = label.trim();
  const m = /^(?:Титул|Рамка):\s*(.+)$/u.exec(trimmed);
  return m ? m[1].trim() : trimmed;
}
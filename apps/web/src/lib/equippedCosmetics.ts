import type { EquippedCosmeticView } from "@tapforge/shared";

export function equippedCosmeticByKind(
  list: EquippedCosmeticView[] | undefined,
  kind: "frame" | "title",
): EquippedCosmeticView | null {
  return list?.find((c) => c.kind === kind) ?? null;
}
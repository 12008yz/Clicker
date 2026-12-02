import { comboBadgeColor } from "../hooks/useComboDisplay";
import "./ComboBadge.css";

type Props = {
  displayMult: number;
  visible: boolean;
};

export function ComboBadge({ displayMult, visible }: Props) {
  const color = comboBadgeColor(displayMult);
  return (
    <p
      className={`combo-badge${visible ? " combo-badge--on" : ""}`}
      style={{ color, textShadow: `0 0 14px ${color}88` }}
      aria-hidden={!visible}
    >
      combo ×{displayMult.toFixed(2)}
    </p>
  );
}
import type { SlotSymbolId } from "@tapforge/shared";
import "./SlotSymbol.css";

type Props = {
  id: SlotSymbolId;
  size?: "sm" | "md" | "lg";
  className?: string;
};

export function SlotSymbol({ id, size = "md", className }: Props) {
  return (
    <svg
      className={`slot-symbol slot-symbol--${size} slot-symbol--${id}${className ? ` ${className}` : ""}`}
      viewBox="0 0 64 64"
      aria-hidden
    >
      <SlotArt id={id} />
    </svg>
  );
}

function SlotArt({ id }: { id: SlotSymbolId }) {
  switch (id) {
    case "helm":
      return (
        <>
          <defs>
            <linearGradient id="helmG" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>
          <path
            d="M12 38c0-14 9-24 20-26 11 2 20 12 20 26v6H12v-6z"
            fill="url(#helmG)"
          />
          <path d="M20 40h24v4H20z" fill="#334155" />
          <rect x="30" y="20" width="4" height="16" rx="1" fill="#fbbf24" />
        </>
      );
    case "hammer":
      return (
        <>
          <rect x="28" y="8" width="22" height="14" rx="3" fill="#78716c" />
          <rect x="30" y="22" width="8" height="36" rx="2" fill="#a16207" />
          <rect x="26" y="10" width="4" height="10" fill="#d6d3d1" />
        </>
      );
    case "anvil":
      return (
        <>
          <path d="M8 44h48l-4 8H12l-4-8z" fill="#44403c" />
          <path d="M14 32h36l6 12H8l6-12z" fill="#57534e" />
          <rect x="18" y="28" width="28" height="6" rx="1" fill="#78716c" />
        </>
      );
    case "gloves":
      return (
        <>
          <path
            d="M16 36c0-8 6-14 14-14h4c8 0 14 6 14 14v16H16V36z"
            fill="#b45309"
          />
          <path d="M24 22v10M32 20v12M40 22v10" stroke="#78350f" strokeWidth="3" />
        </>
      );
    case "ingot":
      return (
        <>
          <defs>
            <linearGradient id="ingotG" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <path d="M10 28l22-12 22 12-22 12L10 28z" fill="url(#ingotG)" />
          <path d="M32 16v24M10 28h44" stroke="#92400e" strokeWidth="1" opacity="0.5" />
        </>
      );
    case "wild":
      return (
        <>
          <circle cx="32" cy="36" r="18" fill="#7c2d12" opacity="0.35" />
          <path
            d="M32 14c-4 10-2 18 0 26 2-8 4-16 0-26zM22 24c8 4 12 10 10 18 6-6 8-14 10-18-8 2-14 6-20 0zM42 24c-8 4-12 10-10 18-6-6-8-14-10-18 8 2 14 6 20 0z"
            fill="#fb923c"
          />
          <text x="32" y="56" textAnchor="middle" fontSize="9" fill="#fdba74" fontWeight="700">
            W
          </text>
        </>
      );
    case "bonus":
      return (
        <>
          <polygon
            points="32,8 38,26 58,26 42,38 48,56 32,44 16,56 22,38 6,26 26,26"
            fill="#fde047"
            stroke="#ca8a04"
            strokeWidth="2"
          />
          <circle cx="32" cy="32" r="6" fill="#fef9c3" />
        </>
      );
    default:
      return null;
  }
}
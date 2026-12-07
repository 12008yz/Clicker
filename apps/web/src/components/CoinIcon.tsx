import "./CoinIcon.css";

type Props = {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
};

const SIZES = { sm: 24, md: 28, lg: 32, xl: 40 } as const;

export function CoinIcon({ size = "md", className = "" }: Props) {
  const px = SIZES[size];
  return (
    <img
      className={["coin-icon", `coin-icon--${size}`, className].filter(Boolean).join(" ")}
      src={`${import.meta.env.BASE_URL}icons/tapforge-gold-coin.png`}
      width={px}
      height={px}
      alt=""
      aria-hidden
      decoding="async"
      draggable={false}
    />
  );
}
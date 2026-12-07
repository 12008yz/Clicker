import { CoinIcon } from "./CoinIcon";
import "./GoldPriceInline.css";

type Props = {
  text: string;
  /** Coin icon size next to the amount */
  coinSize?: "sm" | "md";
};

export function GoldPriceInline({ text, coinSize = "sm" }: Props) {
  return (
    <span className="gold-price-inline">
      <span>{text}</span>
      <CoinIcon size={coinSize} />
    </span>
  );
}
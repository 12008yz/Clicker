import { boostArtSrc } from "../lib/boost-art";
import "./BoostArtThumb.css";

type Props = {
  sku: string;
  size?: "xs" | "sm" | "md";
};

export function BoostArtThumb({ sku, size = "md" }: Props) {
  const src = boostArtSrc(sku);
  return (
    <span className={`boost-art-thumb boost-art-thumb--${size}`}>
      {src ? (
        <img src={src} alt="" width={80} height={80} decoding="async" loading="lazy" />
      ) : (
        <span className="boost-art-thumb__ph" aria-hidden />
      )}
    </span>
  );
}
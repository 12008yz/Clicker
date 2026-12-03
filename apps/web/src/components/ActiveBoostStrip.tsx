import type { MeResponse } from "@tapforge/shared";
import { useBoostClock } from "../hooks/useBoostClock";
import {
  BOOST_DURATION_SEC,
  boostChipLabel,
  formatBoostRemaining,
  mapActiveBoosts,
} from "../lib/boost-ui";
import { BoostArtThumb } from "./BoostArtThumb";
import "./ActiveBoostStrip.css";

type Props = {
  me: MeResponse;
};

export function ActiveBoostStrip({ me }: Props) {
  const catalog = new Map(
    Object.entries(BOOST_DURATION_SEC).map(([sku, durationSec]) => [
      sku,
      {
        sku,
        durationSec,
        title: "",
        description: "",
        starsPrice: 0,
      },
    ]),
  );
  const now = useBoostClock(me.boosts.length);
  const active = mapActiveBoosts(me.boosts, catalog, now);

  if (!active.length) return null;

  return (
    <div className="boost-strip" role="region" aria-label="Активные усиления">
      <ul className="boost-strip__list">
        {active.map((b) => (
          <li key={b.sku} className="boost-strip__item game-chip">
            <BoostArtThumb sku={b.sku} size="sm" />
            <div className="boost-strip__meta">
              <span className="boost-strip__label">{boostChipLabel(b.sku)}</span>
              <span className="boost-strip__time">
                {formatBoostRemaining(b.remainingSec)}
              </span>
            </div>
            <div className="boost-strip__bar game-bar" aria-hidden>
              <div
                className="game-bar__fill game-bar__fill--boost"
                style={{ width: `${b.pct}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
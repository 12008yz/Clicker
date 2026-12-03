import type { MeResponse } from "@tapforge/shared";
import { rankForLevel } from "@tapforge/shared";
import { APP_NAME } from "@tapforge/shared";
import "./AppTopBar.css";

type Props = {
  me: MeResponse;
  coinsDisplay: string;
  onOpenShop?: () => void;
  onOpenRewards?: () => void;
};

export function AppTopBar({
  me,
  coinsDisplay,
  onOpenShop,
  onOpenRewards,
}: Props) {
  const rank = rankForLevel(me.profile.level);
  const diamonds = me.profile.diamonds ?? "0";

  return (
    <header className="app-topbar">
      <div className="app-topbar__brand" aria-label={APP_NAME}>
        <span className="app-topbar__logo-mark" aria-hidden>
          ◆
        </span>
        <span className="app-topbar__logo-text">{APP_NAME}</span>
      </div>

      <div className="app-topbar__balances">
        <button
          type="button"
          className="app-topbar__pill"
          onClick={onOpenRewards}
          aria-label="Лавка наград"
        >
          <span className="coin-ico coin-ico--sm" aria-hidden />
          <span className="app-topbar__amount">
            {Number(coinsDisplay).toLocaleString("ru-RU")}
          </span>
        </button>
        <button
          type="button"
          className="app-topbar__pill app-topbar__pill--gems"
          onClick={onOpenRewards}
          aria-label="Бриллианты"
        >
          <span className="diamond-ico diamond-ico--sm" aria-hidden />
          <span className="app-topbar__amount">
            {Number(diamonds).toLocaleString("ru-RU")}
          </span>
        </button>
        {onOpenShop && (
          <button
            type="button"
            className="app-topbar__plus"
            onClick={onOpenShop}
            aria-label="Усиления"
          >
            +
          </button>
        )}
      </div>

      <div className="app-topbar__level" title={rank.tier}>
        <span className="app-topbar__level-inner" aria-hidden>
          {me.profile.level}
        </span>
        <span className="visually-hidden">Уровень {me.profile.level}</span>
      </div>
    </header>
  );
}
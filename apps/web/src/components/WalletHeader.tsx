import { CoinIcon } from "./CoinIcon";
import "./WalletHeader.css";

type Props = {
  balanceDisplay: string;
  onTopUp: () => void;
  onWithdraw: () => void;
};

export function WalletHeader({
  balanceDisplay,
  onTopUp,
  onWithdraw,
}: Props) {
  const dot = balanceDisplay.lastIndexOf(".");
  const wholePart = dot >= 0 ? balanceDisplay.slice(0, dot) : balanceDisplay;
  const fracPart = dot >= 0 ? balanceDisplay.slice(dot) : ".0";

  return (
    <header className="wallet-header" aria-label="Баланс" data-tour="wallet">
      <div className="wallet-header__balance">
        <CoinIcon size="xl" className="wallet-header__coin" />
        <div className="wallet-header__amounts">
          <span className="wallet-header__value">
            {wholePart}
            <span className="wallet-header__frac">{fracPart}</span>
          </span>
          <span className="wallet-header__label">золото</span>
        </div>
      </div>
      <div className="wallet-header__actions">
        <button
          type="button"
          className="wallet-header__action wallet-header__action--topup"
          onClick={onTopUp}
        >
          Пополнить
        </button>
        <button
          type="button"
          className="wallet-header__action wallet-header__action--withdraw"
          onClick={onWithdraw}
        >
          Вывод
        </button>
      </div>
    </header>
  );
}
import { formatCoinBalance } from "../lib/format";
import { CoinIcon } from "./CoinIcon";
import "./WalletHeader.css";

type Props = {
  coinsDisplay: string;
  earnRemainderMilli?: number;
  onTopUp: () => void;
  onWithdraw: () => void;
};

export function WalletHeader({
  coinsDisplay,
  earnRemainderMilli = 0,
  onTopUp,
  onWithdraw,
}: Props) {
  const formatted = formatCoinBalance(coinsDisplay, earnRemainderMilli);

  return (
    <header className="wallet-header" aria-label="Баланс" data-tour="wallet">
      <div className="wallet-header__balance">
        <CoinIcon size="xl" className="wallet-header__coin" />
        <div className="wallet-header__amounts">
          <span className="wallet-header__value">{formatted}</span>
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
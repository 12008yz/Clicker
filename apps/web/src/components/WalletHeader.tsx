import "./WalletHeader.css";

type Props = {
  coinsDisplay: string;
  onTopUp: () => void;
};

function formatBalance(coins: string): string {
  try {
    return BigInt(coins).toLocaleString("ru-RU");
  } catch {
    return coins;
  }
}

export function WalletHeader({ coinsDisplay, onTopUp }: Props) {
  const formatted = formatBalance(coinsDisplay);

  return (
    <header className="wallet-header" aria-label="Баланс">
      <div className="wallet-header__balance">
        <span className="wallet-header__coin" aria-hidden />
        <div className="wallet-header__amounts">
          <span className="wallet-header__value">{formatted}</span>
          <span className="wallet-header__label">золото</span>
        </div>
      </div>
      <button type="button" className="wallet-header__topup" onClick={onTopUp}>
        <span className="wallet-header__topup-star" aria-hidden>
          ★
        </span>
        <span className="wallet-header__topup-label">Пополнить</span>
      </button>
    </header>
  );
}
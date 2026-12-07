import type { MeResponse } from "@tapforge/shared";
import { ShopScreen } from "../screens/ShopScreen";
import "./CashierModal.css";

type Props = {
  token: string;
  me: MeResponse;
  onClose: () => void;
  onPurchased: () => void;
};

export function CashierModal({ token, me, onClose, onPurchased }: Props) {
  return (
    <div
      className="cashier-modal-backdrop"
      role="dialog"
      aria-modal
      aria-label="Касса"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cashier-modal-sheet">
        <header className="cashier-modal__head">
          <h2 className="screen-title">Касса</h2>
          <button
            type="button"
            className="cashier-modal__close"
            aria-label="Закрыть"
            onClick={onClose}
          >
            ×
          </button>
        </header>
        <div className="cashier-modal__body">
          <ShopScreen token={token} me={me} onPurchased={onPurchased} />
        </div>
      </div>
    </div>
  );
}
import type { MeResponse } from "@tapforge/shared";
import { CashierTopUp } from "./CashierTopUp";
import "./CashierModal.css";

type Props = {
  token: string;
  me: MeResponse;
  onClose: () => void;
  onPurchased: () => void;
  expandBoosts?: boolean;
};

export function CashierModal({
  token,
  me,
  onClose,
  onPurchased,
  expandBoosts = false,
}: Props) {
  return (
    <div
      className="cashier-modal-backdrop"
      role="dialog"
      aria-modal
      aria-label={expandBoosts ? "Усиления" : "Пополнение"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cashier-modal-sheet">
        <header className="cashier-modal__head">
          <h2 className="screen-title cashier-modal__title">
            {expandBoosts ? "Усиления" : "Пополнить"}
          </h2>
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
          <CashierTopUp
            token={token}
            me={me}
            onPurchased={onPurchased}
            initialBoostsOpen={expandBoosts}
            goldCompactBuyLabel={expandBoosts ? undefined : "Взять"}
          />
        </div>
      </div>
    </div>
  );
}
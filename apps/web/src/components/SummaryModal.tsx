import "./SummaryModal.css";

type Props = {
  offline: string;
  autoclick: string;
  onClose: () => void;
};

export function SummaryModal({ offline, autoclick, onClose }: Props) {
  const total = BigInt(offline) + BigInt(autoclick);
  if (total === 0n) return null;

  return (
    <div className="summary-backdrop" role="dialog">
      <div className="summary-card">
        <h3>Пока тебя не было</h3>
        <p className="summary-total">+{total.toString()} монет</p>
        {offline !== "0" && (
          <p className="summary-line">Офлайн: +{offline}</p>
        )}
        {autoclick !== "0" && (
          <p className="summary-line">Автоклик: +{autoclick}</p>
        )}
        <button type="button" onClick={onClose}>
          Забрать
        </button>
      </div>
    </div>
  );
}
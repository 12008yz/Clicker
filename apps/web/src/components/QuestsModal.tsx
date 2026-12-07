import { DailyQuestsPanel } from "./DailyQuestsPanel";
import "./QuestsModal.css";

type Props = {
  token: string;
  onClose: () => void;
  onCoinsChange: (coins: string) => void;
  onRefreshMe?: () => void;
};

function IconGearSoon() {
  return (
    <svg
      className="quests-modal__gear-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <path
        d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M19.4 13a7.9 7.9 0 0 0 .1-2l2-1.2-2-3.4-2.3.7a8 8 0 0 0-1.7-1L15 3.5h-6L8.5 6.1a8 8 0 0 0-1.7 1l-2.3-.7-2 3.4 2 1.2a7.9 7.9 0 0 0 0 2l-2 1.2 2 3.4 2.3-.7a8 8 0 0 0 1.7 1L9 20.5h6l.5-2.6a8 8 0 0 0 1.7-1l2.3.7 2-3.4-2-1.2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function QuestsModal({
  token,
  onClose,
  onCoinsChange,
  onRefreshMe,
}: Props) {
  return (
    <div
      className="quests-modal-backdrop"
      role="dialog"
      aria-modal
      aria-label="Задания"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="quests-modal-sheet">
        <header className="quests-modal__head">
          <h2 className="screen-title">Задания</h2>
          <button
            type="button"
            className="quests-modal__close"
            aria-label="Закрыть"
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className="quests-modal__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected
            className="active"
          >
            Ежедневные
          </button>
          <div
            className="quests-modal__tab-soon"
            role="tab"
            aria-selected={false}
            aria-disabled
          >
            <IconGearSoon />
            <span className="quests-modal__tab-soon-label">Сезон</span>
            <span className="quests-modal__tab-soon-badge">скоро</span>
          </div>
        </div>

        <div className="quests-modal__body">
          <DailyQuestsPanel
            token={token}
            active
            embedded
            onCoinsChange={onCoinsChange}
            onStreakMaybe={onRefreshMe}
          />
        </div>
      </div>
    </div>
  );
}
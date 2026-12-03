import { useState } from "react";
import { DailyQuestsPanel } from "./DailyQuestsPanel";
import { SeasonPassPanel } from "./SeasonPassPanel";
import "./QuestsModal.css";

type Tab = "daily" | "season";

type Props = {
  token: string;
  onClose: () => void;
  onCoinsChange: (coins: string) => void;
  onRefreshMe?: () => void;
};

export function QuestsModal({
  token,
  onClose,
  onCoinsChange,
  onRefreshMe,
}: Props) {
  const [tab, setTab] = useState<Tab>("daily");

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
            aria-selected={tab === "daily"}
            className={tab === "daily" ? "active" : ""}
            onClick={() => setTab("daily")}
          >
            Ежедневные
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "season"}
            className={tab === "season" ? "active" : ""}
            onClick={() => setTab("season")}
          >
            Сезон
          </button>
        </div>

        <div className="quests-modal__body">
          {tab === "daily" ? (
            <DailyQuestsPanel
              token={token}
              active
              onCoinsChange={onCoinsChange}
              onStreakMaybe={onRefreshMe}
            />
          ) : (
            <div className="quests-modal__season">
              <SeasonPassPanel
                token={token}
                active
                onCoinsChange={onCoinsChange}
                onPremiumPurchased={onRefreshMe}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
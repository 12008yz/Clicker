import { publicUrl } from "../lib/publicUrl";
import { WEEKLY_CHEST_HERO_ASSET } from "../lib/cosmeticFrames";
import type { CasesAwaitAvailability } from "../lib/casesAwaitPrompt";
import "./CasesAwaitModal.css";

const DAILY_CASE_ART = publicUrl("promo/case-welcome.png");

type Props = {
  availability: CasesAwaitAvailability;
  onClose: () => void;
  onGoShop: () => void;
  onGoProfile: () => void;
};

export function CasesAwaitModal({
  availability,
  onClose,
  onGoShop,
  onGoProfile,
}: Props) {
  const { daily, weekly } = availability;
  const both = daily && weekly;

  return (
    <div
      className="cases-await-backdrop"
      role="dialog"
      aria-labelledby="cases-await-title"
      aria-modal="true"
    >
      <div className="cases-await-card">
        <button
          type="button"
          className="cases-await-card__close"
          aria-label="Закрыть"
          onClick={onClose}
        >
          ×
        </button>

        <div className="cases-await-card__halo" aria-hidden />

        <p className="cases-await-card__eyebrow">Сегодня для тебя</p>
        <h2 id="cases-await-title" className="cases-await-card__title">
          {both
            ? "Два сундука ждут!"
            : daily
              ? "Ежедневный сундук готов"
              : "Сундук недели готов"}
        </h2>
        <p className="cases-await-card__lead">
          {both
            ? "Бесплатный кейс — во вкладке «Лавка», сундук недели — в «Профиле»."
            : daily
              ? "Забери бесплатный стартовый кейс во вкладке «Лавка» внизу."
              : "Открой сундук недели в «Профиле» — награда уже доступна."}
        </p>

        <ul className="cases-await-list">
          {daily ? (
            <li className="cases-await-item cases-await-item--daily">
              <img
                className="cases-await-item__art"
                src={DAILY_CASE_ART}
                alt=""
                width={72}
                height={72}
                decoding="async"
              />
              <div className="cases-await-item__body">
                <span className="cases-await-item__tag">Ежедневный</span>
                <strong>Стартовый сундук</strong>
                <span className="cases-await-item__where muted small">
                  Вкладка «Лавка»
                </span>
              </div>
              <button
                type="button"
                className="btn-primary cases-await-item__cta"
                onClick={onGoShop}
              >
                В лавку
              </button>
            </li>
          ) : null}
          {weekly ? (
            <li className="cases-await-item cases-await-item--weekly">
              <img
                className="cases-await-item__art cases-await-item__art--weekly"
                src={WEEKLY_CHEST_HERO_ASSET}
                alt=""
                width={72}
                height={72}
                decoding="async"
              />
              <div className="cases-await-item__body">
                <span className="cases-await-item__tag">Неделя</span>
                <strong>Сундук недели</strong>
                <span className="cases-await-item__where muted small">
                  Вкладка «Профиль»
                </span>
              </div>
              <button
                type="button"
                className="btn-primary cases-await-item__cta"
                onClick={onGoProfile}
              >
                В профиль
              </button>
            </li>
          ) : null}
        </ul>

        <button
          type="button"
          className="cases-await-card__dismiss btn-ghost"
          onClick={onClose}
        >
          Позже
        </button>
      </div>
    </div>
  );
}
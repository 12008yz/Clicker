export const LEGAL_VERSION = "1.0";
export const LEGAL_UPDATED = "2026-12-02";

export type LegalDocId = "privacy" | "terms";

export type LegalDoc = {
  id: LegalDocId;
  title: string;
  paragraphs: string[];
  version: string;
  updated: string;
};

export const LEGAL_DOCS: Record<LegalDocId, LegalDoc> = {
  privacy: {
    id: "privacy",
    title: "Политика конфиденциальности",
    version: LEGAL_VERSION,
    updated: LEGAL_UPDATED,
    paragraphs: [
      "TapForge — казуальная игра в Telegram Mini App.",
      "Мы храним: telegram_id, username и имя из Telegram, игровой прогресс (монеты, уровень, квесты, сезон, клан, косметику, покупки Stars), служебные данные для рейтинга и антифрода.",
      "Мы не собираем карты, кошельки и документы. Оплата Stars обрабатывается Telegram.",
      "Данные нужны для входа, игры, рейтинга и защиты от злоупотреблений. В публичном топе ваш telegram_id не показывается.",
      "Данные хранятся, пока существует аккаунт. Удаление — по запросу в поддержку.",
      "Мы не продаём персональные данные. Хостинг-провайдеры могут обрабатывать данные только для работы сервиса.",
    ],
  },
  terms: {
    id: "terms",
    title: "Пользовательское соглашение",
    version: LEGAL_VERSION,
    updated: LEGAL_UPDATED,
    paragraphs: [
      "TapForge — игра, а не финансовый сервис. Монеты и опыт не выводятся и не имеют денежной стоимости.",
      "Усилители и Season Pass покупаются за Telegram Stars (XTR) по правилам Telegram.",
      "Подарки за активность команда может отправить вручную: без гарантии, без фиксированного курса, это не вывод очков.",
      "Запрещены читы, боты и накрутка. Доступ может быть ограничен.",
      "Игра предоставляется «как есть». Условия могут обновляться; продолжая играть, вы соглашаетесь с актуальной версией.",
    ],
  },
};
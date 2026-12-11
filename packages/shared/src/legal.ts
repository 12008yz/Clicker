export const LEGAL_VERSION = "2.3";
export const LEGAL_UPDATED = "2026-12-11";

/** Публичные ссылки (без персональных реквизитов в коде приложения). */
export const LEGAL_OPERATOR = {
  brand: "TapForge",
  botUrl: "https://t.me/TapForgeMoneyBot",
  publicGroupUrl: "https://t.me/loveapp_tg",
  webAppUrl: "https://novayaglava.space/tapforge/",
  siteUrl: "https://novayaglava.space",
} as const;

/** Полные юридические страницы на сайте (реквизиты, email, оферта). */
export const LEGAL_SITE = {
  offer: `${LEGAL_OPERATOR.siteUrl}/offer`,
  privacy: `${LEGAL_OPERATOR.siteUrl}/privacy`,
  refund: `${LEGAL_OPERATOR.siteUrl}/refund`,
  payment: `${LEGAL_OPERATOR.siteUrl}/payment`,
  security: `${LEGAL_OPERATOR.siteUrl}/security`,
  contacts: `${LEGAL_OPERATOR.siteUrl}/contacts`,
  home: `${LEGAL_OPERATOR.siteUrl}/`,
} as const;

export const LEGAL_DOC_IDS = [
  "terms",
  "privacy",
  "prices",
  "payment",
  "refund",
  "security",
  "contacts",
] as const;

export type LegalDocId = (typeof LEGAL_DOC_IDS)[number];

export function isLegalDocId(id: string): id is LegalDocId {
  return (LEGAL_DOC_IDS as readonly string[]).includes(id);
}

/** Краткие тексты в Mini App; полная версия — LEGAL_SITE или legalPublicUrl. */
export function legalPublicUrl(docId: LegalDocId): string {
  return `${LEGAL_OPERATOR.siteUrl}/legal/${docId}`;
}

export const LEGAL_DOC_LABELS: Record<LegalDocId, string> = {
  terms: "Пользовательское соглашение",
  privacy: "Политика конфиденциальности",
  prices: "Товары и цены",
  payment: "Порядок оплаты",
  refund: "Возврат и отмена",
  security: "Информационная безопасность",
  contacts: "Контакты и реквизиты",
};

export type LegalDoc = {
  id: LegalDocId;
  title: string;
  paragraphs: string[];
  version: string;
  updated: string;
};

const B = LEGAL_OPERATOR.brand;
const S = LEGAL_SITE;

const FULL_OFFER = `Полная оферта и реквизиты исполнителя: ${S.offer}`;
const FULL_PRIVACY = `Полная политика персональных данных (оператор, контакты): ${S.privacy}`;
const FULL_CONTACTS = `Контакты, email и реквизиты ИП: ${S.contacts}`;
const SUPPORT = `Поддержка и претензии — через контакты на сайте: ${S.contacts} (укажите telegram_id).`;

export const LEGAL_DOCS: Record<LegalDocId, LegalDoc> = {
  terms: {
    id: "terms",
    title: "Пользовательское соглашение",
    version: LEGAL_VERSION,
    updated: LEGAL_UPDATED,
    paragraphs: [
      `${B} — казуальная игра в Telegram Mini App. Ниже — краткие правила. Юридически значимая оферта с данными исполнителя опубликована по ссылке.`,
      FULL_OFFER,
      "Акцепт — вход через Telegram, игра, оплата цифровых товаров в магазине.",
      "Продаются цифровые товары: пакеты внутриигрового золота, усилители, Season Pass. Золото и опыт не выводятся и не обмениваются на деньги. Оплата в рублях картой — покупка выбранного пакета золота, не обмен валют.",
      "Запрещены читы, боты и накрутка. Сервис «как есть». Актуальная оферта всегда на сайте по ссылке выше.",
      SUPPORT,
    ],
  },
  privacy: {
    id: "privacy",
    title: "Политика конфиденциальности",
    version: LEGAL_VERSION,
    updated: LEGAL_UPDATED,
    paragraphs: [
      "Краткое изложение для игроков. Сведения об операторе персональных данных, email и полный текст — только на сайте.",
      FULL_PRIVACY,
      `Обрабатываем: telegram_id, профиль Telegram, игровой прогресс, данные покупок, служебные данные для рейтинга и антифрода. Карты не храним — оплата через Telegram Stars и Unitpay.`,
      "Цели: игра, покупки, поддержка, требования закона. Не продаём персональные данные.",
      SUPPORT,
    ],
  },
  prices: {
    id: "prices",
    title: "Товары и цены",
    version: LEGAL_VERSION,
    updated: LEGAL_UPDATED,
    paragraphs: [
      `Цифровые товары в ${B}. В магазине приложения цена видна до оплаты.`,
      "Пакеты золота (⭐): 1 560 — 12 ⭐; 6 300 — 45 ⭐; 18 000 — 120 ⭐; 77 500 — 500 ⭐.",
      "Усилители (⭐): офлайн 8 ч — 20; ×2 на 1 ч — 30; заряд ×3, 2 ч — 39; запас ×2, 2 ч — 44; офлайн+энергия 8 ч — 75; автоклик 2 ч — 50. Season Pass — 99 ⭐.",
      "Оплата картой: рубли за выбранный пакет золота — сумма в форме Unitpay до оплаты. Зачисление в Telegram, обычно сразу, до 24 ч при сбое.",
      `Подробный прайс и условия на сайте: ${S.home}`,
    ],
  },
  payment: {
    id: "payment",
    title: "Порядок оплаты",
    version: LEGAL_VERSION,
    updated: LEGAL_UPDATED,
    paragraphs: [
      "Stars: товар в магазине → оплата в Telegram → зачисление на аккаунт.",
      "Карта (Unitpay): пакет золота → email для чека → оплата на стороне Unitpay/банка → зачисление золота. До подтверждения платёж можно отменить.",
      `Полное описание порядка оплаты: ${S.payment}`,
      FULL_OFFER,
    ],
  },
  refund: {
    id: "refund",
    title: "Возврат и отмена",
    version: LEGAL_VERSION,
    updated: LEGAL_UPDATED,
    paragraphs: [
      "Цифровые товары зачисляются после оплаты; после использования золота/бустов возврат, как правило, не делается.",
      "Исключения: двойное списание, оплата без зачисления более 24 часов — обращение через контакты на сайте.",
      `Полные условия возврата: ${S.refund}`,
      SUPPORT,
    ],
  },
  security: {
    id: "security",
    title: "Информационная безопасность",
    version: LEGAL_VERSION,
    updated: LEGAL_UPDATED,
    paragraphs: [
      "HTTPS между приложением и сервером. Данные карт только у Unitpay/банка (PCI DSS). Секреты не в клиенте.",
      "Callback Unitpay проверяется по подписи и IP. Подробности на сайте.",
      `Политика информационной безопасности: ${S.security}`,
    ],
  },
  contacts: {
    id: "contacts",
    title: "Контакты и реквизиты",
    version: LEGAL_VERSION,
    updated: LEGAL_UPDATED,
    paragraphs: [
      "В приложении реквизиты исполнителя не дублируются. Откройте страницу в браузере:",
      FULL_CONTACTS,
      `Оферта: ${S.offer}`,
      `Персональные данные: ${S.privacy} · Возврат: ${S.refund} · Оплата: ${S.payment} · Безопасность: ${S.security}`,
      `Игра: ${LEGAL_OPERATOR.botUrl} · Группа: ${LEGAL_OPERATOR.publicGroupUrl}`,
      `Краткие тексты TapForge (API): ${legalPublicUrl("terms")} — остальные разделы аналогично по /legal/…`,
    ],
  },
};
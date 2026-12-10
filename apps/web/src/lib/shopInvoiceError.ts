import { formatApiError } from "./apiErrors";

/** Сообщения для игрока при ошибке POST /shop/invoice (код из body.error). */
export function shopInvoiceErrorMessage(code: string): string {
  const shared = formatApiError(code);
  if (shared !== code) return shared;

  switch (code) {
    case "bot_not_configured":
      return "Оплата на сервере не настроена. Администратору нужен BOT_TOKEN и работающий бот (см. docs/STARS_PAYMENTS_SETUP.md).";
    case "sku_not_found":
      return "Этот товар сейчас недоступен. Обнови страницу или выбери другой пакет.";
    case "invalid_body":
      return "Ошибка запроса. Обнови приложение и попробуй снова.";
    case "invoice_failed":
      return (
        "Сервер не смог создать счёт в Telegram. Обычно на VPS нужен TELEGRAM_PROXY в .env " +
        "(как для рассылки) и Payments в BotFather. Попробуй через минуту или напиши в поддержку."
      );
    default:
      if (code.endsWith("_503")) {
        return shopInvoiceErrorMessage("bot_not_configured");
      }
      if (code.endsWith("_502")) {
        return shopInvoiceErrorMessage("invoice_failed");
      }
      if (code.endsWith("_404")) {
        return shopInvoiceErrorMessage("sku_not_found");
      }
      return "Не удалось открыть оплату Stars. Открой игру в Telegram и попробуй снова.";
  }
}

export function shopInvoiceErrorFromUnknown(err: unknown): string {
  if (err instanceof Error && err.message.trim()) {
    const msg = err.message.trim();
    if (/[а-яА-ЯёЁ]/.test(msg)) return msg;
    return shopInvoiceErrorMessage(msg);
  }
  return shopInvoiceErrorMessage("");
}
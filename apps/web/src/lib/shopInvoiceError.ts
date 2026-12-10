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
    default:
      if (code.endsWith("_503")) {
        return shopInvoiceErrorMessage("bot_not_configured");
      }
      if (code.endsWith("_404")) {
        return shopInvoiceErrorMessage("sku_not_found");
      }
      return "Не удалось открыть оплату Stars. Открой игру в Telegram и попробуй снова.";
  }
}

export function shopInvoiceErrorFromUnknown(err: unknown): string {
  if (err instanceof Error && err.message.trim()) {
    return shopInvoiceErrorMessage(err.message.trim());
  }
  return shopInvoiceErrorMessage("");
}
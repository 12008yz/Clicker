import { createInvoice } from "../api";
import { shopInvoiceErrorFromUnknown } from "./shopInvoiceError";

const PAYMENT_FAILED_RU =
  "Оплата не завершилась: Telegram не дождался ответа бота. " +
  "Обычно на сервере не работает webhook или нет TELEGRAM_PROXY. " +
  "Попробуй через минуту. Если снова крутится «Подождите» — напиши в поддержку.";

const NOT_IN_TELEGRAM_RU =
  "Оплата Stars доступна только внутри Telegram. Открой игру кнопкой «Играть» в боте.";

export type StarsInvoiceStatus = "paid" | "cancelled" | "failed" | "pending";

/**
 * Открывает счёт Stars и ждёт callback openInvoice.
 * @returns paid | cancelled | failed — или throw при ошибке создания счёта.
 */
export async function openStarsInvoice(
  token: string,
  sku: string,
): Promise<StarsInvoiceStatus> {
  const { invoiceUrl } = await createInvoice(token, sku);
  const tg = window.Telegram?.WebApp;

  if (!tg?.openInvoice) {
    throw new Error(NOT_IN_TELEGRAM_RU);
  }

  return new Promise<StarsInvoiceStatus>((resolve, reject) => {
    try {
      tg.openInvoice(invoiceUrl, (status) => {
        if (status === "paid") {
          resolve("paid");
          return;
        }
        if (status === "failed") {
          reject(new Error(PAYMENT_FAILED_RU));
          return;
        }
        if (status === "cancelled") {
          resolve("cancelled");
          return;
        }
        resolve("pending");
      });
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)));
    }
  });
}

export async function buyStarsSku(
  token: string,
  sku: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const status = await openStarsInvoice(token, sku);
    if (status === "paid") return { ok: true };
    return { ok: false, error: "" };
  } catch (e) {
    return { ok: false, error: shopInvoiceErrorFromUnknown(e) };
  }
}
/** Человекочитаемый текст для кодов из api() и HTTP-статусов в message. */
export function formatApiError(key: string): string {
  if (key === "request_timeout") {
    return "Сервер долго не отвечает. Подожди пару секунд и попробуй снова.";
  }
  if (key === "rate_limit_unavailable") {
    return "Сервер перегружен. Подожди и попробуй снова.";
  }
  if (key === "api_method_not_allowed" || key.endsWith("_405")) {
    return (
      "Запрос не дошёл до API игры (ошибка 405). " +
      "На сервере: VITE_API_URL=https://домен без /tapforge, nginx → :3001 " +
      "(deploy/nginx-tapforge-api-locations.conf), пересобери фронт."
    );
  }
  return key;
}
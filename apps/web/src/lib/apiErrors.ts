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
  if (key === "api_bad_response") {
    return (
      "Сервер отдал HTML вместо JSON (часто nginx без маршрута /players). " +
      "На VPS: git pull и ./scripts/server-deploy.sh --nginx"
    );
  }
  if (key === "not_found") return "Игрок не найден.";
  if (key === "invalid_id") return "Некорректный id игрока.";
  if (key === "unauthorized" || key === "invalid_token" || key === "session_stale") {
    return "Сессия устарела — закрой и снова открой Mini App из бота.";
  }
  return key;
}

export function publicProfileErrorMessage(err: unknown): string {
  const key = err instanceof Error ? err.message : "error";
  const mapped = formatApiError(key);
  if (mapped !== key) return mapped;
  if (key.endsWith("_404")) return "Игрок не найден.";
  if (key.endsWith("_401")) {
    return "Сессия устарела — закрой и снова открой Mini App из бота.";
  }
  return "Не удалось загрузить профиль. Попробуй ещё раз.";
}
/** Игровой календарный день (Europe/Moscow) → `YYYY-MM-DD`. */
export function gameDateKey(now: Date, timeZone = "Europe/Moscow"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Для хранения в Postgres `@db.Date`. Полдень UTC, чтобы DATE не съехал в соседний день. */
export function gameDateFromKey(key: string): Date {
  return new Date(`${key}T12:00:00.000Z`);
}
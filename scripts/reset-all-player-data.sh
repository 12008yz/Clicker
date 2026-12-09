#!/usr/bin/env bash
# Полный сброс всех игроков и прогресса (как первый запуск для каждого telegram_id).
#
# На VPS:
#   cd /opt/tapforge
#   bash scripts/reset-all-player-data.sh --dry-run
#   bash scripts/reset-all-player-data.sh
#   FORCE=1 bash scripts/reset-all-player-data.sh
#
# Через Node (если есть .env с DATABASE_URL):
#   pnpm db:reset-players -- --dry-run
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

DRY=0
for arg in "$@"; do
  case "$arg" in
    --dry-run|-n) DRY=1 ;;
  esac
done

sql() {
  docker compose exec -T postgres psql -U tapforge -d tapforge -v ON_ERROR_STOP=1 "$@"
}

echo "=== TapForge: полный сброс игроков ==="
echo

echo "Сейчас в БД:"
sql -c "
  SELECT
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM profiles) AS profiles,
    (SELECT COUNT(*) FROM loot_wins) AS loot_wins,
    (SELECT COUNT(*) FROM purchases) AS purchases,
    (SELECT COUNT(*) FROM clans) AS clans;
"

echo
echo "Не трогаем: boost_catalog, cosmetics, game_config, seasons."
echo

if [[ "$DRY" == 1 ]]; then
  echo "Dry-run: TRUNCATE не выполнялся."
  exit 0
fi

if [[ "${FORCE:-}" != "1" ]]; then
  read -r -p "Удалить ВСЕХ пользователей и весь прогресс? [y/N] " ans
  if [[ "${ans,,}" != "y" && "${ans,,}" != "yes" && "${ans,,}" != "д" && "${ans,,}" != "да" ]]; then
    echo "Отменено."
    exit 0
  fi
fi

echo "TRUNCATE users, clans…"
sql -c 'TRUNCATE TABLE "users" CASCADE;'
sql -c 'TRUNCATE TABLE "clans" CASCADE;'

if docker compose exec -T redis redis-cli FLUSHDB >/dev/null 2>&1; then
  echo "Redis: FLUSHDB OK"
else
  echo "Redis: пропуск (контейнер недоступен)"
fi

echo
echo "После сброса:"
sql -c "
  SELECT
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM profiles) AS profiles,
    (SELECT COUNT(*) FROM loot_wins) AS loot_wins;
"

echo
echo "Готово. Игроки при следующем входе создают аккаунт с нуля."
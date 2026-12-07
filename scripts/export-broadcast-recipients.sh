#!/usr/bin/env bash
# Список telegram_id для рассылки с ПК. Запуск на VPS:
#   bash /opt/tapforge/scripts/export-broadcast-recipients.sh > recipients.txt
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

docker compose exec -T postgres psql -U tapforge -d tapforge -t -A -c \
  "SELECT telegram_id::text FROM users WHERE banned_at IS NULL ORDER BY created_at;"
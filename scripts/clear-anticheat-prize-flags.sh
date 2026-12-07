#!/usr/bin/env bash
# Снять античит-приз у всех: fraud_suspect + combo_anomaly_hits.
# Не трогает banned_at (реальный бан аккаунта).
#
# На VPS:
#   bash /opt/tapforge/scripts/clear-anticheat-prize-flags.sh
#
# Сначала только посмотреть, кого затронет:
#   bash /opt/tapforge/scripts/clear-anticheat-prize-flags.sh --dry-run
#
# Без вопроса (SSH без TTY):
#   FORCE=1 bash /opt/tapforge/scripts/clear-anticheat-prize-flags.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

DRY=0
if [[ "${1:-}" == "--dry-run" || "${1:-}" == "-n" ]]; then
  DRY=1
fi

sql() {
  docker compose exec -T postgres psql -U tapforge -d tapforge -v ON_ERROR_STOP=1 "$@"
}

echo "=== TapForge: сброс античита (приз топа) ==="
echo

echo "Сейчас помечены (fraud_suspect или combo_anomaly_hits > 0):"
sql -c "
  SELECT
    COUNT(*) FILTER (WHERE fraud_suspect) AS fraud_suspect,
    COUNT(*) FILTER (WHERE combo_anomaly_hits > 0) AS with_anomaly_hits,
    COUNT(*) FILTER (WHERE fraud_suspect OR combo_anomaly_hits > 0) AS any_flag
  FROM users;
"

echo
echo "Примеры (до 15):"
sql -c "
  SELECT id, telegram_id, username, fraud_suspect, combo_anomaly_hits
  FROM users
  WHERE fraud_suspect OR combo_anomaly_hits > 0
  ORDER BY combo_anomaly_hits DESC, created_at
  LIMIT 15;
"

if [[ "$DRY" == 1 ]]; then
  echo
  echo "Dry-run: UPDATE не выполнялся. Запусти без --dry-run для сброса."
  exit 0
fi

if [[ "${FORCE:-}" != "1" ]]; then
  echo
  read -r -p "Сбросить fraud_suspect и combo_anomaly_hits у ВСЕХ пользователей? [y/N] " ans
  if [[ "${ans,,}" != "y" && "${ans,,}" != "yes" && "${ans,,}" != "д" && "${ans,,}" != "да" ]]; then
    echo "Отменено."
    exit 0
  fi
fi

echo "Обновляю…"
sql -c "
  UPDATE users
  SET
    fraud_suspect = false,
    combo_anomaly_hits = 0
  WHERE fraud_suspect OR combo_anomaly_hits <> 0;
"

echo
echo "После сброса:"
sql -c "
  SELECT
    COUNT(*) FILTER (WHERE fraud_suspect) AS fraud_suspect,
    COUNT(*) FILTER (WHERE combo_anomaly_hits > 0) AS with_anomaly_hits
  FROM users;
"

echo
echo "Готово. Перезапуск API не обязателен; игроки увидят приз в топе после обновления экрана."
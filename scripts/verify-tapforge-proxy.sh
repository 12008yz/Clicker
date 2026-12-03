#!/usr/bin/env bash
# Проверка, что POST уходит в tapforge-api, а не в статику Mini App (405).
# VPS: bash /opt/tapforge/scripts/verify-tapforge-proxy.sh [BASE_URL]
set -euo pipefail
BASE="${1:-http://127.0.0.1:3001}"

check_post() {
  local path="$1"
  local body="$2"
  local code
  code="$(curl -s -o /dev/null -w "%{http_code}" -X POST "${BASE}${path}" \
    -H "Content-Type: application/json" \
    -d "$body" 2>/dev/null || echo "000")"
  if [[ "$code" == "405" ]]; then
    echo "FAIL $path → HTTP $code (прокси/VITE_API_URL)"
    exit 1
  fi
  echo "OK   $path → HTTP $code (не 405; 401/400 без токена — норма)"
}

check_post "/exchange/coins-for-diamonds" '{"count":1}'
check_post "/loot/open-case" '{"caseId":"welcome"}'
check_post "/loot/spin-wheel" "{}"
check_post "/game/click" '{"count":1}'
check_post "/game/sync" "{}"
check_post "/shop/invoice" '{"sku":"mult_x2_1h"}'
echo "Готово: на POST-маршрутах нет 405."
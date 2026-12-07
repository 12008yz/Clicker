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

check_get() {
  local path="$1"
  local code
  local ctype
  code="$(curl -s -o /dev/null -w "%{http_code}" "${BASE}${path}" 2>/dev/null || echo "000")"
  ctype="$(curl -sI "${BASE}${path}" 2>/dev/null | awk -F': ' 'tolower($1)=="content-type"{print $2}' | tr -d '\r' || true)"
  if [[ "$code" == "405" ]]; then
    echo "FAIL GET $path → HTTP $code"
    exit 1
  fi
  if [[ "$ctype" == *"text/html"* ]]; then
    echo "FAIL GET $path → HTML (прокси не отдаёт API, проверь players в nginx)"
    exit 1
  fi
  echo "OK   GET $path → HTTP $code (не 405/HTML; 401 без токена — норма)"
}

check_get "/players/cmj0000000000000000000001"

echo "Готово: POST и GET /players без 405/HTML."
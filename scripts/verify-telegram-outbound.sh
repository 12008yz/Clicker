#!/usr/bin/env bash
# Проверка исходящих запросов к api.telegram.org (рассылка, getMe).
# Запуск на VPS: bash /opt/tapforge/scripts/verify-telegram-outbound.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/.env}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Нет $ENV_FILE"
  exit 1
fi

# shellcheck disable=SC1090
set -a
source <(grep -E '^(BOT_TOKEN|TELEGRAM_PROXY)=' "$ENV_FILE" | sed 's/\r$//')
set +a

if [[ -z "${BOT_TOKEN:-}" ]]; then
  echo "В $ENV_FILE нет BOT_TOKEN"
  exit 1
fi

URL="https://api.telegram.org/bot${BOT_TOKEN}/getMe"

echo "=== Прямой запрос (без прокси) ==="
if curl -sS -m 12 -o /tmp/tg-getme-direct.json -w "HTTP %{http_code}\n" "$URL"; then
  head -c 200 /tmp/tg-getme-direct.json
  echo ""
else
  echo "Не удалось (ожидаемо на многих VPS в РФ)."
fi

if [[ -n "${TELEGRAM_PROXY:-}" ]]; then
  echo ""
  echo "=== Через TELEGRAM_PROXY (${TELEGRAM_PROXY%%@*}@…) ==="
  if curl -sS -m 20 -x "$TELEGRAM_PROXY" -o /tmp/tg-getme-proxy.json -w "HTTP %{http_code}\n" "$URL"; then
    if grep -q '"ok":true' /tmp/tg-getme-proxy.json; then
      echo "OK — бот доступен через прокси."
      grep -o '"username":"[^"]*"' /tmp/tg-getme-proxy.json || true
      echo ""
      echo "=== createInvoiceLink (Stars XTR, как в игре) ==="
      INVOICE_URL="https://api.telegram.org/bot${BOT_TOKEN}/createInvoiceLink"
      INVOICE_BODY='{"title":"Test","description":"TapForge probe","payload":"probe-invoice","provider_token":"","currency":"XTR","prices":[{"label":"Test","amount":1}]}'
      if curl -sS -m 25 -x "$TELEGRAM_PROXY" -X POST "$INVOICE_URL" \
        -H "Content-Type: application/json" \
        -d "$INVOICE_BODY" \
        -o /tmp/tg-invoice.json -w "HTTP %{http_code}\n"; then
        if grep -q '"ok":true' /tmp/tg-invoice.json; then
          echo "OK — createInvoiceLink (оплата в Mini App должна открываться)."
          head -c 120 /tmp/tg-invoice.json
          echo ""
        else
          echo "FAIL — createInvoiceLink:"
          cat /tmp/tg-invoice.json
          echo ""
          echo "Часто: BotFather → Payments для этого бота."
          exit 1
        fi
      else
        echo "FAIL — createInvoiceLink timeout"
        exit 1
      fi
    else
      cat /tmp/tg-getme-proxy.json
      echo ""
      echo "Прокси ответил, но getMe не ok — проверь BOT_TOKEN."
      exit 1
    fi
  else
    echo "Прокси не сработал — проверь, что сервис прокси запущен и URL верный (socks5:// или http://)."
    exit 1
  fi
else
  echo ""
  echo "TELEGRAM_PROXY не задан в $ENV_FILE."
  echo "Скопируй значение из .env pyBot (тот же VPS) или подними SOCKS/HTTP прокси до api.telegram.org."
  exit 1
fi
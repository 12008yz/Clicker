#!/usr/bin/env bash
# Регистрация webhook TapForge с типами обновлений для Stars.
# VPS: bash /opt/tapforge/scripts/set-webhook.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/.env}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Нет $ENV_FILE"
  exit 1
fi

# shellcheck disable=SC1090
set -a
source <(grep -E '^(BOT_TOKEN|PUBLIC_API_URL|TELEGRAM_WEBHOOK_PATH|BOT_SECRET_TOKEN|TELEGRAM_PROXY)=' "$ENV_FILE" | sed 's/\r$//')
set +a

if [[ -z "${BOT_TOKEN:-}" ]]; then
  echo "В $ENV_FILE нет BOT_TOKEN"
  exit 1
fi
if [[ -z "${PUBLIC_API_URL:-}" ]]; then
  echo "В $ENV_FILE нет PUBLIC_API_URL"
  exit 1
fi

PATH_HOOK="${TELEGRAM_WEBHOOK_PATH:-/webhook/telegram}"
URL="${PUBLIC_API_URL%/}${PATH_HOOK}"

CURL=(curl -sS -m 30)
if [[ -n "${TELEGRAM_PROXY:-}" ]]; then
  CURL+=(-x "$TELEGRAM_PROXY")
fi

API="https://api.telegram.org/bot${BOT_TOKEN}"

# Явно — иначе Telegram оставляет старый allowed_updates (часто без pre_checkout после других ботов).
BODY="$(node -e "
const url = process.argv[1];
const secret = process.argv[2] || '';
const payload = {
  url,
  drop_pending_updates: true,
  allowed_updates: ['message', 'pre_checkout_query', 'callback_query'],
};
if (secret) payload.secret_token = secret;
console.log(JSON.stringify(payload));
" "$URL" "${BOT_SECRET_TOKEN:-}")"

echo "=== setWebhook → $URL ==="
RESP="$("${CURL[@]}" -X POST "${API}/setWebhook" \
  -H "Content-Type: application/json" \
  -d "$BODY")"
echo "$RESP"
if ! grep -q '"ok":true' <<<"$RESP"; then
  echo "FAIL setWebhook"
  exit 1
fi

echo ""
echo "=== getWebhookInfo ==="
INFO="$("${CURL[@]}" "${API}/getWebhookInfo")"
echo "$INFO"

if grep -q '"last_error_message":[^n]' <<<"$INFO" && ! grep -q '"last_error_message":null' <<<"$INFO"; then
  echo "WARN: last_error_message не пустой — смотри URL/сертификат/nginx."
fi

if grep -q 'pre_checkout_query' <<<"$INFO"; then
  echo "OK: pre_checkout_query в allowed_updates."
elif grep -qE '"allowed_updates":\[\]|"allowed_updates":\[\s*\]' <<<"$INFO"; then
  echo "OK: allowed_updates пустой (Telegram шлёт все типы, включая pre_checkout)."
elif ! grep -q 'allowed_updates' <<<"$INFO"; then
  echo "OK: allowed_updates не задан (все типы по умолчанию)."
else
  echo "FAIL: allowed_updates есть, но без pre_checkout_query — Stars зависнут на «Подождите»."
  exit 1
fi
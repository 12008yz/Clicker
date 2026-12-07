#!/usr/bin/env bash
# Текст в личку от бота (curl → api.telegram.org).
# На VPS в РФ нужен TELEGRAM_PROXY в .env — иначе timeout.
#
#   bash scripts/send-bot-message.sh --chat 123456789 --text "Привет"
#   bash scripts/send-bot-message.sh --chat @username --text "<b>Важно</b>" --html
#
# chat — твой telegram id (напиши боту /start) или @username / -100… канал.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/.env}"

CHAT=""
TEXT=""
HTML=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --chat) CHAT="$2"; shift 2 ;;
    --text) TEXT="$2"; shift 2 ;;
    --html) HTML=1; shift ;;
    --env) ENV_FILE="$2"; shift 2 ;;
    -h|--help)
      sed -n '2,12p' "$0"
      exit 0
      ;;
    *) echo "Неизвестный аргумент: $1"; exit 1 ;;
  esac
done

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Нет $ENV_FILE"
  exit 1
fi
if [[ -z "$CHAT" || -z "$TEXT" ]]; then
  echo "Нужно: --chat ID и --text \"сообщение\""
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

API="https://api.telegram.org/bot${BOT_TOKEN}/sendMessage"
BODY="$(node -e "
const chat = process.argv[1];
const text = process.argv[2];
const html = process.argv[3] === '1';
const o = { chat_id: chat, text };
if (html) o.parse_mode = 'HTML';
console.log(JSON.stringify(o));
" "$CHAT" "$TEXT" "$HTML")"

CURL=(curl -sS -m 45 -X POST "$API" -H "Content-Type: application/json" -d "$BODY")
if [[ -n "${TELEGRAM_PROXY:-}" ]]; then
  CURL+=(-x "$TELEGRAM_PROXY")
  echo "Прокси: ${TELEGRAM_PROXY%%@*}@…"
else
  echo "TELEGRAM_PROXY не задан — на VPS в РФ часто не сработает."
fi

RAW="$("${CURL[@]}")"
echo "$RAW" | node -e "
const fs = require('fs');
const j = JSON.parse(fs.readFileSync(0, 'utf8'));
if (j.ok) {
  console.log('OK message_id=' + j.result.message_id);
  process.exit(0);
}
console.error(JSON.stringify(j, null, 2));
process.exit(1);
"
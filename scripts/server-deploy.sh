#!/usr/bin/env bash
# Обновление TapForge на VPS после git pull. Запуск: /opt/tapforge/scripts/server-deploy.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ ! -f "$ROOT/.env" ]]; then
  echo "Нет $ROOT/.env — скопируй: cp .env.shared-domain.example .env && nano .env"
  exit 1
fi

export VITE_BASE_PATH="${VITE_BASE_PATH:-/tapforge/}"
export VITE_API_URL="${VITE_API_URL:-https://novayaglava.space}"

docker compose up -d postgres redis
pnpm install --frozen-lockfile
pnpm --filter @tapforge/shared build
pnpm --filter @tapforge/api build
pnpm db:push

pnpm --filter @tapforge/web build
mkdir -p /var/www/tapforge
# --delete: иначе старые index-*.js и sfx/wheel-tick.mp3 остаются (Telegram/WebView кешируют старый бандл).
if command -v rsync >/dev/null 2>&1; then
  rsync -a --delete apps/web/dist/ /var/www/tapforge/
else
  rm -rf /var/www/tapforge/assets
  cp -a apps/web/dist/. /var/www/tapforge/
  rm -f /var/www/tapforge/sfx/wheel-tick.mp3 /var/www/tapforge/sfx/case-win.mp3
fi

if [[ -f "$ROOT/deploy/tapforge-api.service" ]]; then
  cp "$ROOT/deploy/tapforge-api.service" /etc/systemd/system/tapforge-api.service
  sed -i 's/User=www-data/User=root/' /etc/systemd/system/tapforge-api.service || true
  systemctl daemon-reload
fi

systemctl enable tapforge-api
systemctl restart tapforge-api

API_PORT="$(grep -E '^PORT=' "$ROOT/.env" | cut -d= -f2 || true)"
API_PORT="${API_PORT:-3001}"

echo "API health:"
curl -s "http://127.0.0.1:${API_PORT}/health"

NGINX_SITE="/etc/nginx/sites-enabled/loveapp"

if [[ "${1:-}" == "--nginx" ]]; then
  cp "$ROOT/deploy/loveapp-novayaglava.full.conf" "$NGINX_SITE"
  echo "Обновлён $NGINX_SITE"
elif [[ -f "$ROOT/scripts/nginx-ensure-tapforge-api.sh" ]]; then
  bash "$ROOT/scripts/nginx-ensure-tapforge-api.sh" || true
fi

# После git pull обновлён include deploy/nginx-tapforge-api-locations.conf — нужен reload.
if command -v nginx >/dev/null 2>&1; then
  if nginx -t 2>/dev/null; then
    systemctl reload nginx
    echo "nginx reloaded (подхватил TapForge API locations, в т.ч. /players/)"
  else
    echo "WARN: nginx -t не прошёл — проверь конфиг или запусти: ./scripts/server-deploy.sh --nginx"
  fi
fi

if [[ -f "$ROOT/scripts/verify-tapforge-proxy.sh" ]]; then
  bash "$ROOT/scripts/verify-tapforge-proxy.sh" "http://127.0.0.1:${API_PORT}" || true
  PUBLIC_BASE="${VITE_API_URL:-}"
  if [[ -n "$PUBLIC_BASE" && "$PUBLIC_BASE" =~ ^https?:// ]]; then
    echo "Проверка через публичный URL (${PUBLIC_BASE}):"
    bash "$ROOT/scripts/verify-tapforge-proxy.sh" "${PUBLIC_BASE%/}" || true
  fi
fi

if grep -rq "wheel-tick\|wheelTick\|case-win\|caseWin" /var/www/tapforge 2>/dev/null; then
  echo "WARN: в /var/www/tapforge ещё есть старые звуки/бандл — проверь rsync --delete или закрой Mini App в Telegram и открой снова."
else
  echo "OK: wheel-tick / case-win в статике не найдены."
fi

echo "Готово. Webhook с ПК: scripts/set-webhook.ps1 (с VPS api.telegram.org часто недоступен)."
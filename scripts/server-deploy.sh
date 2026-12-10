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
export BUILD_GIT_SHA="$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
export VITE_BUILD_SHA="$BUILD_GIT_SHA"

docker compose up -d postgres redis
pnpm install --frozen-lockfile
pnpm --filter @tapforge/shared build
pnpm --filter @tapforge/api build
pnpm db:push

VITE_BUILD_SHA="$BUILD_GIT_SHA" pnpm --filter @tapforge/web build

GIT_HEAD="$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
DIST_JS="$(grep -oE 'index-[^"]+\.js' apps/web/dist/index.html | head -n1 || true)"
echo "Сборка: commit=${GIT_HEAD} bundle=${DIST_JS:-?}"

mkdir -p /var/www/tapforge
# --delete: иначе старые index-*.js и sfx/wheel-tick.mp3 остаются (Telegram/WebView кешируют старый бандл).
if command -v rsync >/dev/null 2>&1; then
  rsync -a --delete apps/web/dist/ /var/www/tapforge/
else
  rm -rf /var/www/tapforge/assets
  cp -a apps/web/dist/. /var/www/tapforge/
  rm -f /var/www/tapforge/sfx/wheel-tick.mp3 /var/www/tapforge/sfx/case-win.mp3
fi

LIVE_JS="$(grep -oE 'index-[^"]+\.js' /var/www/tapforge/index.html | head -n1 || true)"
if [[ -n "$DIST_JS" && "$DIST_JS" != "$LIVE_JS" ]]; then
  echo "ERROR: /var/www/tapforge/index.html ($LIVE_JS) != dist ($DIST_JS)" >&2
  exit 1
fi
echo "Статика: /var/www/tapforge → ${LIVE_JS:-index.html}"

LIVE_CSS="$(grep -oE 'index-[^"]+\.css' /var/www/tapforge/index.html | head -n1 || true)"
for f in /var/www/tapforge/assets/index-*.js; do
  [[ -f "$f" ]] || continue
  base="$(basename "$f")"
  [[ "$base" == "$LIVE_JS" ]] && continue
  rm -f "$f"
  echo "Удалён старый JS: $base (Telegram мог кешировать index.html на него)"
done
for f in /var/www/tapforge/assets/index-*.css; do
  [[ -f "$f" ]] || continue
  base="$(basename "$f")"
  [[ "$base" == "$LIVE_CSS" ]] && continue
  rm -f "$f"
  echo "Удалён старый CSS: $base"
done

if [[ -f "$ROOT/deploy/tapforge-api.service" ]]; then
  cp "$ROOT/deploy/tapforge-api.service" /etc/systemd/system/tapforge-api.service
  sed -i 's/User=www-data/User=root/' /etc/systemd/system/tapforge-api.service || true
  systemctl daemon-reload
fi

mkdir -p /etc/systemd/system/tapforge-api.service.d
cat > /etc/systemd/system/tapforge-api.service.d/build.conf <<EOF
[Service]
Environment=BUILD_GIT_SHA=${BUILD_GIT_SHA}
EOF
systemctl daemon-reload
systemctl enable tapforge-api
systemctl restart tapforge-api

API_PORT="$(grep -E '^PORT=' "$ROOT/.env" | cut -d= -f2 || true)"
API_PORT="${API_PORT:-3001}"

echo "API health (ждём listen на :${API_PORT}, до ~45 с):"
API_OK=0
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
  if curl -fsS --max-time 3 "http://127.0.0.1:${API_PORT}/health" >/tmp/tapforge-health.json 2>/dev/null; then
    API_OK=1
    cat /tmp/tapforge-health.json
    echo ""
    break
  fi
  sleep 3
done
if [[ "$API_OK" -ne 1 ]]; then
  echo "ERROR: /health не ответил — смотри: systemctl status tapforge-api && journalctl -u tapforge-api -n 80 --no-pager" >&2
  exit 1
fi

HEALTH_ECONOMY="$(node -e "const u='http://127.0.0.1:${API_PORT}/health';fetch(u).then(r=>r.json()).then(j=>console.log(JSON.stringify(j.economy))).catch(()=>process.exit(1))" 2>/dev/null || true)"
echo "API economy: ${HEALTH_ECONOMY:-?} (ожидай tapBaseCoins=0.1 energyRegenMs=9000)"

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

echo "Проверка на сервере:"
echo "  grep index- /var/www/tapforge/index.html"
echo "  curl -fsS https://novayaglava.space/tapforge/index.html | grep index-"
echo "Если URL другой — сравни с /var/www. При Cloudflare: Purge Cache для /tapforge/*."
if [[ -f "$ROOT/scripts/set-webhook.sh" ]]; then
  echo "=== Telegram webhook (Stars: pre_checkout_query) ==="
  if bash "$ROOT/scripts/set-webhook.sh"; then
    echo "Webhook обновлён."
  else
    echo "WARN: set-webhook.sh не удался — с ПК: scripts/set-webhook.ps1 или вручную scripts/set-webhook.sh" >&2
  fi
fi

echo "Готово (commit ${GIT_HEAD})."
#!/usr/bin/env bash
# Вставить include TapForge API в nginx, если его нет (иначе /players → HTML или login loveapp).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NGINX_SITE="${NGINX_SITE:-/etc/nginx/sites-enabled/loveapp}"
INCLUDE_LINE="    include $ROOT/deploy/nginx-tapforge-api-locations.conf;"
MARKER="nginx-tapforge-api-locations.conf"

if [[ ! -f "$NGINX_SITE" ]]; then
  echo "Нет $NGINX_SITE — копируй полный конфиг:"
  echo "  cp $ROOT/deploy/loveapp-novayaglava.full.conf $NGINX_SITE"
  exit 1
fi

if grep -q "$MARKER" "$NGINX_SITE"; then
  echo "OK: TapForge API include уже в $NGINX_SITE"
  exit 0
fi

echo "Добавляю TapForge API include в $NGINX_SITE …"
BACKUP_DIR="${TAPFORGE_NGINX_BACKUP_DIR:-/opt/tapforge/deploy/nginx-backups}"
mkdir -p "$BACKUP_DIR"
cp -a "$NGINX_SITE" "$BACKUP_DIR/$(basename "$NGINX_SITE").bak.$(date +%Y%m%d%H%M%S)"
# Не класть .bak в sites-enabled — nginx подхватывает все файлы и падает на duplicate upstream.
for stale in /etc/nginx/sites-enabled/*.bak.*; do
  [[ -e "$stale" ]] || continue
  echo "Убираю лишний конфиг из sites-enabled: $stale"
  rm -f "$stale"
done

python3 - "$NGINX_SITE" "$INCLUDE_LINE" <<'PY'
import sys
path, include_line = sys.argv[1], sys.argv[2]
text = open(path, encoding="utf-8").read()
anchor = "location /tapforge/"
if anchor not in text:
    anchor = "location / {"
if anchor not in text:
    print("Не найден якорь для вставки (location /tapforge/ или location /)", file=sys.stderr)
    sys.exit(1)
idx = text.index(anchor)
new = text[:idx] + (
    "    # TapForge Mini App API (:3001) — deploy/nginx-tapforge-api-locations.conf\n"
    + include_line + "\n\n"
) + text[idx:]
open(path, "w", encoding="utf-8").write(new)
PY

nginx -t
systemctl reload nginx
echo "nginx reloaded — /players должен идти на :3001"
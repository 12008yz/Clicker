# Один VPS и **novayaglava.space**: pyBot + TapForge

Ты платишь **один** домен и **один** сервер. На сайте остаётся **старое приложение** (pyBot: UnitPay, оферта, `/health` на :8088).  
TapForge — **отдельный Telegram-бот**: пользователь живёт в Mini App, в чате **нет ссылок** на сайт (см. `/help`).

Mini App по правилам Telegram всё равно грузится по **скрытому HTTPS URL** (подпуть), но это не «второй сайт» и не второй домен.

## Схема

```text
novayaglava.space/
  /              → pyBot (8088) — как сейчас
  /tapforge/     → статика TapForge (Mini App)
  /webhook/telegram, /auth, /me, /game/… → TapForge API (3001)
```

| Сервис | Процесс | Порт |
|--------|---------|------|
| pyBot | `systemctl pybot` | 8088 |
| loveapp (если есть) | upstream | 3000 |
| TapForge API | `systemctl tapforge-api` | **3001** (`PORT` в `.env`) |
| Postgres/Redis | docker compose в `/opt/tapforge` | 5433, 6379 |

**pyBot не выключаем.** Ставим TapForge рядом.

## `.env` TapForge (`/opt/tapforge/.env`)

```env
BOT_TOKEN=...              # бот TapForge (другой, не pyBot)
BOT_USERNAME=...
BOT_SECRET_TOKEN=...

# Исходящие к api.telegram.org (рассылка, Stars, probe getMe). С VPS без прокси часто timeout.
# Скопируй строку из .env pyBot, если там уже был TELEGRAM_PROXY:
# TELEGRAM_PROXY=socks5://127.0.0.1:1080

USE_POLLING=0
DEV_ALLOW_MOCK_AUTH=0

# Домен тот же; Mini App только в подпути
WEBAPP_URL=https://novayaglava.space/tapforge
PUBLIC_API_URL=https://novayaglava.space
CORS_ORIGIN=https://novayaglava.space

# … DATABASE_URL, REDIS_URL, JWT_SECRET — как в .env.example
```

## Сборка фронта

```bash
cd /opt/tapforge
VITE_BASE_PATH=/tapforge/ \
VITE_API_URL=https://novayaglava.space \
pnpm --filter @tapforge/web build
sudo mkdir -p /var/www/tapforge
# `server-deploy.sh` делает rsync --delete; вручную тоже без старых assets:
# rsync -a --delete apps/web/dist/ /var/www/tapforge/
```

## Nginx

```bash
sudo cp /opt/tapforge/deploy/nginx-novayaglava-shared.conf /etc/nginx/sites-available/pybot
sudo ln -sf /etc/nginx/sites-available/pybot /etc/nginx/sites-enabled/pybot
sudo nginx -t && sudo systemctl reload nginx
```

Проверки:

```bash
curl -s https://novayaglava.space/health              # pyBot (как раньше)
curl -s http://127.0.0.1:3001/health                 # TapForge API (PORT в .env)
bash scripts/verify-telegram-outbound.sh             # getMe через TELEGRAM_PROXY
curl -sI https://novayaglava.space/privacy          # pyBot оферта/ПДн (не LoveApp 404)
curl -s https://novayaglava.space/legal/privacy      # TapForge краткие тексты (API)
curl -sI https://novayaglava.space/tapforge/        # Mini App HTML
# POST не должен отдавать 405 (401 без токена — норма):
bash scripts/verify-tapforge-proxy.sh http://127.0.0.1:3001
bash scripts/verify-tapforge-proxy.sh https://novayaglava.space
```

## BotFather (бот TapForge)

- **Bot Settings → Configure Mini App → Enable Mini App** → `https://novayaglava.space/tapforge` — кнопка **«Открыть»** в списке чатов на телефоне
- **Menu Button** → тот же URL (кнопка у поля ввода внутри чата; API тоже вызывает `setChatMenuButton` при старте)
- **/setdomain** → `novayaglava.space` (домен один; у pyBot и TapForge он общий, пути разные)
- Описание — TapForge / COPY_GUIDE, не путать с DocBot

## Webhook

```text
https://novayaglava.space/webhook/telegram
```

Скрипт: `PUBLIC_API_URL=https://novayaglava.space` + `scripts/set-webhook.ps1`.

## В чате

Тексты бота **не** рекламируют novayaglava и UnitPay. Legal — только внутри Mini App (Профиль). Кнопка «Играть» открывает `/tapforge/` — это техническое требование Telegram, не «второй лендинг».

`/health` снаружи по-прежнему **pyBot**. Статус TapForge — `curl 127.0.0.1:3001/health` на VPS.

См. также: [MIGRATE_FROM_PYBOT.md](./MIGRATE_FROM_PYBOT.md) (сценарий «полная замена»), [DEPLOY_REG.RU.md](./DEPLOY_REG.RU.md).
# Деплой TapForge на VPS (Reg.ru и аналоги)

Цель: **снять старый бот/проект** с сервера и поднять **TapForge** с **новым** `BOT_TOKEN`, HTTPS и webhook (не polling).

**pyBot на novayaglava.space, без второго домена:** [DEPLOY_SAME_DOMAIN.md](./DEPLOY_SAME_DOMAIN.md). Полная замена pyBot: [MIGRATE_FROM_PYBOT.md](./MIGRATE_FROM_PYBOT.md).

> Один процесс API = один webhook. Старый бот нужно **остановить** и для старого токена вызвать `deleteWebhook`, иначе Telegram продолжит слать апдейты на старый URL.

---

## 0. Что подготовить локально

- Новый токен TapForge в BotFather (старый **revoke**, если светился в чате).
- Два HTTPS-адреса (можно на одном домене):
  - **Mini App:** `WEBAPP_URL` — например `https://tapforge.ваш-домен.ru`
  - **API:** `PUBLIC_API_URL` — например `https://api.ваш-домен.ru` (удобнее) **или** отдельный порт за nginx.
- В DNS Reg.ru: A-записи на IP VPS.

---

## 1. Снять старый проект на сервере

SSH на VPS. Найди, как крутился старый бот:

```bash
# systemd?
systemctl list-units --type=service | grep -iE 'bot|node|clicker'
sudo systemctl stop <имя> && sudo systemctl disable <имя>

# docker?
docker ps
cd /path/to/old-project && docker compose down

# pm2?
pm2 list && pm2 delete all   # только если это единственное на pm2
```

**Nginx / ISPmanager:** отключи старый site или убери `location`, которые вели на старый бэкенд.

**Старый Telegram webhook** (если помнишь старый токен):

```bash
curl "https://api.telegram.org/bot<СТАРЫЙ_ТОКЕН>/deleteWebhook?drop_pending_updates=true"
```

Сделай бэкап старого `.env` и БД, если нужны данные: `cp .env .env.bak.$(date +%F)`.

---

## 2. Залить TapForge

```bash
sudo mkdir -p /opt/tapforge && sudo chown $USER:$USER /opt/tapforge
cd /opt/tapforge
git clone <url-репозитория> .
# или rsync/scp с Windows: проект целиком без node_modules
```

На сервере: **Node 22**, **pnpm**, **Docker** (для Postgres + Redis).

```bash
docker compose up -d postgres redis
pnpm install --frozen-lockfile
pnpm --filter @tapforge/shared build
pnpm db:push
```

---

## 3. Прод `.env` (корень репозитория)

Скопируй `.env.example` → `.env` и задай:

| Переменная | Прод |
|------------|------|
| `BOT_TOKEN` | новый TapForge |
| `BOT_USERNAME` | без @ |
| `BOT_SECRET_TOKEN` | длинная случайная строка |
| `USE_POLLING` | **0** |
| `DEV_ALLOW_MOCK_AUTH` | **0** |
| `WEBAPP_URL` | `https://…` Mini App |
| `PUBLIC_API_URL` | `https://…` API |
| `CORS_ORIGIN` | = `WEBAPP_URL` |
| `JWT_SECRET` | новый длинный секрет |
| `DATABASE_URL` | `postgresql://tapforge:ПАРОЛЬ@127.0.0.1:5433/tapforge` (порт compose) |
| `REDIS_URL` | `redis://127.0.0.1:6379` |
| `SUPPORT_CONTACT` | `@ваш_ник` |

Смени пароль Postgres в `docker-compose.yml` / `DATABASE_URL`, не оставляй `tapforge/tapforge` в проде.

---

## 4. Сборка фронта и API

```bash
# API на сервере (вариант A: docker profile full)
docker compose --profile full build api
docker compose --profile full up -d api

# вариант B: systemd + node dist (после pnpm --filter @tapforge/api build)
```

Фронт (build-time API URL):

```bash
cd apps/web
VITE_API_URL=https://api.ваш-домен.ru pnpm build
# статика: apps/web/dist → /var/www/tapforge/
```

---

## 5. Nginx (пример)

**Сайт игры** — отдаёт `dist`, SPA fallback:

```nginx
server {
    listen 443 ssl http2;
    server_name tapforge.ваш-домен.ru;
  # ssl_certificate ... (Let's Encrypt certbot)

    root /var/www/tapforge;
    index index.html;
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

**API** — прокси на `127.0.0.1:3000`:

```nginx
server {
    listen 443 ssl http2;
    server_name api.ваш-домен.ru;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Проверка: `curl https://api.ваш-домен.ru/health`

---

## 6. Telegram: webhook и Mini App

```bash
curl -X POST "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d "{
    \"url\": \"https://api.ваш-домен.ru/webhook/telegram\",
    \"secret_token\": \"<BOT_SECRET_TOKEN из .env>\",
    \"drop_pending_updates\": true,
    \"allowed_updates\": [\"message\", \"pre_checkout_query\", \"callback_query\"]
  }"

Или на VPS: `bash /opt/tapforge/scripts/set-webhook.sh` (делает то же; `server-deploy.sh` вызывает после рестарта API).
```

BotFather:

1. **Bot Settings → Configure Mini App → Enable Mini App** → URL = `WEBAPP_URL` (кнопка «Открыть» в списке чатов)
2. **Menu Button** → тот же `WEBAPP_URL` (внутри чата; API вызывает `setChatMenuButton` при старте)
3. **/setdomain** → домен Mini App (без пути)
3. Stars / payments — [STARS_PAYMENTS_SETUP.md](./STARS_PAYMENTS_SETUP.md) + `pnpm check:payments`

Проверка webhook:

```bash
curl "https://api.telegram.org/bot<BOT_TOKEN>/getWebhookInfo"
```

В боте: `/start` → «Играть», Mini App открывается по HTTPS.

---

## 7. systemd (если API не в Docker)

`/etc/systemd/system/tapforge-api.service`:

```ini
[Unit]
Description=TapForge API
After=docker.service
Requires=docker.service

[Service]
WorkingDirectory=/opt/tapforge/apps/api
EnvironmentFile=/opt/tapforge/.env
ExecStart=/usr/bin/node dist/index.js
Restart=always

[Install]
WantedBy=multi-user.target
```

`pnpm --filter @tapforge/api build` перед первым стартом.

---

## 8. Чеклист после деплоя

- [ ] `GET /health` → db + redis ok
- [ ] Mini App из Telegram, не mock
- [ ] `POST /auth/telegram` → `/me` 200
- [ ] Покупка Stars (тест) + refund вручную при необходимости
- [ ] Старый контейнер/сервис **не** слушает 3000
- [ ] `USE_POLLING=0`, в логах «Telegram webhook registered», не «polling»

---

## Частые ошибки на Reg.ru

| Симптом | Причина |
|---------|---------|
| Кнопки Web App нет | `WEBAPP_URL` не HTTPS |
| 401 / CORS | `CORS_ORIGIN` ≠ URL Mini App |
| Два бота «дерутся» | Старый процесс + webhook не снят |
| Платежи не приходят | webhook не на тот URL / нет `secret_token` |

---

*Обновляй только **новый** бот; старый проект можно удалить с диска после бэкапа.*
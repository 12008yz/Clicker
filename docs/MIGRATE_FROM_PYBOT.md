# pyBot и TapForge на одном VPS

**Обычный сценарий (один домен, pyBot не трогаем):** [DEPLOY_SAME_DOMAIN.md](./DEPLOY_SAME_DOMAIN.md) — `novayaglava.space` + подпуть `/tapforge/`, доплата за домен не нужна.

Ниже — **полная замена** pyBot (если когда-нибудь понадобится). На сервере сейчас, по [pyBot deploy](../pyBot/docs/deploy-regru.md):

| Было (pyBot) | Станет (TapForge) |
|--------------|-------------------|
| `/opt/pyBot` | `/opt/tapforge` |
| `systemctl pybot` (Python polling) | `systemctl tapforge-api` (Node + webhook) |
| nginx → `127.0.0.1:8088` | см. shared nginx или отдельный домен |
| UnitPay, `/offer`, LLM | **нет** — только Stars (XTR) в Mini App |
| `TELEGRAM_BOT_TOKEN` в `.env` | `BOT_TOKEN` (можно **другой** бот TapForge) |

> pyBot работал через **long polling**, webhook снимать не обязательно. Если на том же токене когда-то ставили webhook — сделай `deleteWebhook`.

---

## A. На сервере: снять pyBot

```bash
sudo systemctl stop pybot
sudo systemctl disable pybot

# Бэкап (при желании оставить код)
sudo mv /opt/pyBot /opt/pyBot.bak.$(date +%F)

# Nginx: убрать старый site
sudo rm -f /etc/nginx/sites-enabled/pybot
# файл sites-available/pybot можно оставить как архив
sudo nginx -t && sudo systemctl reload nginx
```

Порт **8088** больше никому не нужен.

---

## B. Залить TapForge

```bash
sudo mkdir -p /opt/tapforge /var/www/tapforge
sudo chown -R $USER:$USER /opt/tapforge
# git clone / rsync с Windows — без node_modules

cd /opt/tapforge
# Node 22 + pnpm (corepack enable && corepack prepare pnpm@9.15.0 --activate)

docker compose up -d postgres redis
pnpm install --frozen-lockfile
pnpm --filter @tapforge/shared build
pnpm --filter @tapforge/api exec prisma db push
pnpm --filter @tapforge/api build

# Фронт: API на том же домене, что и Mini App
VITE_API_URL=https://YOUR_DOMAIN pnpm --filter @tapforge/web build
cp -r apps/web/dist/* /var/www/tapforge/
```

---

## C. `.env` в `/opt/tapforge/.env`

Один домен (как у pyBot) — удобный вариант:

```env
BOT_TOKEN=...          # TapForge, не светить в чат
BOT_USERNAME=...       # без @
BOT_SECRET_TOKEN=...   # случайная строка для webhook

USE_POLLING=0
DEV_ALLOW_MOCK_AUTH=0

WEBAPP_URL=https://YOUR_DOMAIN
PUBLIC_API_URL=https://YOUR_DOMAIN
CORS_ORIGIN=https://YOUR_DOMAIN

JWT_SECRET=...         # новый длинный секрет
DATABASE_URL=postgresql://tapforge:ПАРОЛЬ@127.0.0.1:5433/tapforge?schema=public
REDIS_URL=redis://127.0.0.1:6379

GAME_TIMEZONE=Europe/Moscow
SUPPORT_CONTACT=@ваш_ник
ADMIN_USER=admin
ADMIN_PASS=...
```

Смени пароль Postgres в `docker-compose.yml`, не оставляй `tapforge/tapforge` в проде.

Если с VPS **не открывается** `api.telegram.org` (как в pyBot): см. [DEPLOY_REG.RU.md](./DEPLOY_REG.RU.md) — для grammY может понадобиться прокси (отдельная доработка; у pyBot был `TELEGRAM_PROXY`).

---

## D. Nginx

```bash
cd /opt/tapforge
sed "s/YOUR_DOMAIN/ваш-реальный-домен/g" deploy/nginx-tapforge.conf \
  | sudo tee /etc/nginx/sites-available/tapforge
sudo ln -sf /etc/nginx/sites-available/tapforge /etc/nginx/sites-enabled/tapforge
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d ваш-реальный-домен   # если сертификат уже был — certbot обновит server block
```

Проверки:

```bash
curl -s https://YOUR_DOMAIN/health
curl -s https://YOUR_DOMAIN/legal/privacy
```

---

## E. systemd

```bash
sudo cp /opt/tapforge/deploy/tapforge-api.service /etc/systemd/system/
# при необходимости User= тот же, кто владелец /opt/tapforge
sudo nano /etc/systemd/system/tapforge-api.service
sudo chown -R www-data:www-data /opt/tapforge   # или ваш user + поправить unit

sudo systemctl daemon-reload
sudo systemctl enable --now tapforge-api
journalctl -u tapforge-api -f
```

В логах: `Telegram webhook registered`, **не** `polling`.

---

## F. Telegram

**Вариант 1 — новый бот TapForge** (рекомендуется): токен в `.env`, BotFather Menu Button → `WEBAPP_URL`, `/setdomain`.

**Вариант 2 — тот же @username, что и pyBot:** останови pyBot, поставь новый токен после revoke старого; пользователи увидят другой продукт — обнови описание в BotFather.

Webhook:

```bash
curl -X POST "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d "{\"url\":\"https://YOUR_DOMAIN/webhook/telegram\",\"secret_token\":\"<BOT_SECRET_TOKEN>\",\"drop_pending_updates\":true}"
```

Локально: `.\scripts\set-webhook.ps1` с `PUBLIC_API_URL=https://YOUR_DOMAIN`.

---

## G. Чеклист

- [ ] `pybot` stopped & disabled
- [ ] `/health` ok, Mini App открывается из Telegram
- [ ] Старый бот не запущен (`systemctl status pybot` → inactive)
- [ ] Нет прокси на :8088 в nginx
- [ ] Оплата Stars тестом (не UnitPay)

Детали: [DEPLOY_REG.RU.md](./DEPLOY_REG.RU.md), [PRE_LAUNCH.md](./PRE_LAUNCH.md).
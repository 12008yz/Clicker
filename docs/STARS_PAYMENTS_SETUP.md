# Оплата Telegram Stars (золото и усиления)

В приложении уже есть:

- каталог `GET /shop` (пакеты золота + бусты);
- счёт `POST /shop/invoice` → `createInvoiceLink` в валюте **XTR**;
- зачисление после `successful_payment` (webhook или long polling).

Игрок открывает **«Пополнить»** в шапке → касса с золотом и усилениями.

## 1. BotFather

1. Создай или выбери бота → **Bot Settings** → **Payments**.
2. Включи приём **Telegram Stars** / цифровых товаров (для Mini App — без внешнего `provider_token`, в коде уже `currency: "XTR"`, `provider_token: ""`).
3. **Bot Settings** → **Menu Button** → URL Mini App = твой `WEBAPP_URL` (HTTPS).
4. **/setdomain** — домен, с которого открывается Web App (тот же, что в проде).

Тексты инвойсов — по [COPY_GUIDE.md](./COPY_GUIDE.md) (без слов «вывод», «деньги», «GRAM»).

## 2. Переменные окружения API (`/opt/tapforge/.env` или локальный `.env`)

| Переменная | Зачем |
|------------|--------|
| `BOT_TOKEN` | Создание инвойсов и обработка оплат |
| `WEBAPP_URL` | Кнопка «Играть», `openInvoice` |
| `PUBLIC_API_URL` | Публичный HTTPS API для webhook |
| `USE_POLLING=0` | **Прод:** только webhook |
| `USE_POLLING=1` | **Локально:** long polling (без webhook) |
| `BOT_SECRET_TOKEN` | Секрет webhook (рекомендуется) |
| `TELEGRAM_WEBHOOK_PATH` | По умолчанию `/webhook/telegram` |
| `TELEGRAM_PROXY` | С VPS в РФ: `socks5://…` до `api.telegram.org` |

Без `BOT_TOKEN` `POST /shop/invoice` вернёт `503 bot_not_configured`.

## 3. Webhook (прод)

```powershell
$env:BOT_TOKEN = "..."
$env:PUBLIC_API_URL = "https://твой-домен"
$env:BOT_SECRET_TOKEN = "случайная-строка"
.\scripts\set-webhook.ps1
```

В `.env` API: `USE_POLLING=0`. Перезапуск: `systemctl restart tapforge-api`.

В логах должно быть **`Telegram webhook registered`**, не polling.

Проверка:

```bash
curl -s "https://api.telegram.org/bot<TOKEN>/getWebhookInfo"
```

## 4. Локальная разработка

1. `pnpm dev` (API + web).
2. В корневом `.env`: `BOT_TOKEN`, `USE_POLLING=1`, `DATABASE_URL`, `WEBAPP_URL` (tunnel HTTPS, если тестируешь Mini App в Telegram).
3. Tunnel (ngrok / cloudflared) на `5173` и при необходимости на `3000` — Stars **не работают** в обычном браузере без Telegram; нужен Mini App.

## 5. Проверка готовности

```powershell
.\scripts\check-stars-payments.ps1 -EnvFile .\.env
```

На VPS (после `TELEGRAM_PROXY`, как у pyBot — `socks5://127.0.0.1:40000` для WARP):

```bash
bash /opt/tapforge/scripts/verify-telegram-outbound.sh
```

Скрипт проверяет **getMe** и **createInvoiceLink** (XTR). Оба должны быть `ok`.

Или вручную:

```bash
curl -s http://127.0.0.1:3000/health
# payments.starsReady true, telegramApiOk true, activeSkus > 0
curl -s http://127.0.0.1:3000/shop
```

Тестовая покупка в Telegram → Mini App → **Пополнить** → любой пакет → оплата Stars → баланс/буст обновляются после `paid`.

Тестовый возврат (при необходимости): [refundStarPayment](https://core.telegram.org/bots/api#refundstarpayment) в Bot API.

## 6. Каталог (что продаётся)

Сид при старте API (`ensureCatalogSeeded`):

**Золото (Stars → монеты на кошелёк):** `gold_pack_10k` … `gold_pack_500k` — см. `packages/shared/src/gold-packs.ts`.

**Усиления:** автоклик, ×2, офлайн, энергия — см. `apps/api/src/services/shop.ts` (`BOOST_CATALOG_SEED`).

Цены меняются в коде/сиде и в таблице `boost_catalog` (после деплоя upsert обновит строки).

## 7. Типичные проблемы

| Симптом | Решение |
|---------|---------|
| Крутится «Подождите» на подтверждении Stars | Бот не ответил на `pre_checkout`: проверь webhook (`getWebhookInfo`), `USE_POLLING=0` на проде, `TELEGRAM_PROXY`, в логах API `pre_checkout ok` / `pre_checkout failed` |
| После оплаты «Сессия устарела» | Закрой Mini App и открой снова из бота; убедись что `BOT_TOKEN` один на все сервисы; обнови web+api (re-login после Stars) |
| `invoice_failed` / `bot_not_configured` | Нет `BOT_TOKEN` или API без бота |
| Оплата прошла, золота нет | Нет webhook/polling → бот не получил `successful_payment` |
| Timeout при покупке с VPS | `TELEGRAM_PROXY` в `.env`, restart API |
| `invoice_failed` в браузере | Открыть только через Telegram Mini App |
| Два бота на одном токене | Один процесс, `deleteWebhook` у старого деплоя |

## 8. Вывод Stars с баланса бота

Зачисление игрокам — через Stars в игре. Вывод заработанных Stars на Fragment / по правилам Telegram — **вручную** оператором, вне этого репозитория.
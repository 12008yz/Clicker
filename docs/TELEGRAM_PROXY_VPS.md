# Исходящий Telegram с VPS (РФ / Reg.ru)

Рассылка из Mini App и `getMe` на сервере идут **с VPS → api.telegram.org**.  
Webhook (**Telegram → VPS**) может работать **без** прокси.

## Куда что вставлять

| Данные | Куда |
|--------|------|
| `happ://crypt5/...` из TULIP | **Только в приложение Happ** (Windows/Android). **Не** в `.env`. |
| `TELEGRAM_PROXY` в `/opt/tapforge/.env` | Адрес **локального SOCKS/HTTP на VPS**, например `socks5://127.0.0.1:10808` (как у pyBot; Node использует `socks5://`, не только HTTP-прокси) |
| `BOT_TOKEN` | `/opt/tapforge/.env` — тот же бот, что проверен с ПК |

Ссылка `happ://` **не подставляется** в `TELEGRAM_PROXY`. Сначала на VPS поднимается клиент (sing-box / xray / …), он открывает порт на `127.0.0.1`, и **этот** адрес пишется в `TELEGRAM_PROXY`.

## Шаги на VPS (после того как есть SOCKS на 127.0.0.1)

```bash
nano /opt/tapforge/.env
```

Добавь или измени (порт — как в твоём клиенте):

```env
TELEGRAM_PROXY=socks5://127.0.0.1:10808
BOT_TOKEN=...   # без кавычек, бот TapForge
```

```bash
systemctl restart tapforge-api
cd /opt/tapforge && bash scripts/verify-telegram-outbound.sh
```

В Mini App → Рассылка: должно быть **`@имя_бота ок`**, не «API недоступен».

## Как получить SOCKS на VPS с подпиской TULIP

1. В кабинете TULIP: **Ключи** → **Скопировать**.  
   - Если это снова `happ://…` — в поддержку TULIP: *«Нужна подписка для Linux (sing-box/xray) или SOCKS на сервере»*.  
   - Часто дают отдельную `https://…/sub/…` — её импортируют в **sing-box** / **3x-ui** на VPS.

2. Установи на VPS клиент по инструкции TULIP (**Инструкция** в кабинете → Linux).

3. Включи **локальный SOCKS** (mixed-port), только `127.0.0.1`, не открывай наружу.

4. Проверка до TapForge:

```bash
curl -x socks5://127.0.0.1:10808 -m 15 "https://api.telegram.org/bot<TOKEN>/getMe"
```

`"ok":true` → пропиши `TELEGRAM_PROXY` и перезапусти API.

## Лимит устройств TULIP (2/2)

VPS может занять ещё один слот. Освободи устройство в **Устройства** или спроси поддержку.

## Пока нет SOCKS на VPS

Массовая рассылка **с ПК**: `scripts/send-bot-broadcast.ps1` + `recipients.txt` (см. `export-broadcast-recipients.sh`).

## Безопасность

- Не коммить ключи и `happ://` в git.  
- Не публикуй ключ в чатах — перевыпусти подписку в TULIP, если утёк.
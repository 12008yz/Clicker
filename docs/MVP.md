# MVP — чеклист

## Сделано в коде

- [x] `POST /game/click` + Redis rate limit
- [x] `POST /game/sync` — офлайн 50% / 8h, автоклик по тикам
- [x] UI: кузнец-чип, энергия, монеты, XP-bar, 5 вкладок (Bang-стиль)
- [x] Офлайн/автоклик модалка при `sync`
- [x] `GET /shop`, `POST /shop/invoice`, Stars XTR
- [x] grammY: `pre_checkout_query`, `successful_payment` → буст
- [x] Heartbeat sync каждые 20с

## Проверка локально

```powershell
docker compose up -d postgres redis
pnpm dev
```

1. http://localhost:5173 — тапай, счёт растёт.
2. Закрой вкладку на 1–2 мин, открой — модалка офлайн.
3. Магазин: в браузере invoice откроется в новой вкладке; **оплата Stars только в Telegram**.

## Поведение (зафиксировано)

- **Офлайн** — идл ≥ 60 с **и** нет активного автоклика (иначе только тики автоклика).
- **Автоклик** — `last_autoclick_at += ticks * 1s`, cap 8ч на sync (не 120 тиков).
- **Модалка саммари** — только `sync` после входа (`runSync(true)`), не heartbeat.
- **Rate limit**: Redis недоступен → `503` на `/game/click` (fail-closed).
- **Telegram** всегда логинится по `initData`, не берёт старый mock JWT из localStorage.

## DoD (осталось)

- [ ] `refunded_payment` (откат буста) — post-MVP
- [ ] Реальная покупка Stars в Telegram Mini App (HTTPS tunnel)
- [ ] 5–10 тестеров + замер D1
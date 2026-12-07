# TapForge — план разработки

Версия: **2.1** (ревизия календаря GRAM, автоклик, античит combo, env, cron, платежи).

Telegram Mini App. Монетизация — Stars. GRAM — ручные подарки топ-5 после закрытия недели. Продукт: [CONCEPT.md](./CONCEPT.md). Тексты: [COPY_GUIDE.md](./COPY_GUIDE.md).

**Сверка 10 фич:** таблица в CONCEPT. Все SKU и фазы там же.

---

## 1. Цели и критерии успеха

| Этап | Критерий |
|------|----------|
| 0 | Mini App открывается из бота, `GET /me` = 200 |
| MVP | Сессия 3+ мин у друзей; ≥1 покупка Stars; D1 замер |
| v1 | Лидерборд за тестовую «неделю» (в stage — сжатый таймер); admin export |
| v1.5 | Три SKU бустов; квесты закрывают ≥40% D7 в тесте |
| v2 | Реферал даёт ≥1 живого друга; клан виден в рейтинге |
| v2.5 | Test-сезон 48h: pass куплен, тир получен |
| Публичный запуск | Privacy + Terms; COPY_GUIDE; бот без запрещённых слов |

D1 ≥ 30% / D7 ≥ 15% — **ориентиры**, не ворота релиза. Релиз по DoD фазы.

---

## 2. Стек и инфраструктура

| Слой | Выбор |
|------|--------|
| Frontend | React 18, TypeScript, Vite, `@telegram-apps/sdk` (tma.js), Zustand, TanStack Query |
| Backend | Node.js 22, Fastify, TypeScript, Zod |
| ORM | Prisma → PostgreSQL 16 |
| Cache / limits | Redis 7 |
| Bot | grammY в **том же** процессе, что API |
| Shared | `packages/shared` — формулы из CONCEPT |
| CI | lint, typecheck, unit (`shared`), API tests |
| Deploy | Docker Compose: `postgres`, `redis`, `api`; nginx: статика `web` + reverse proxy `/api` |

```text
Clicker/
  apps/web/
  apps/api/          # HTTP + Telegram webhook
  packages/shared/
  docker-compose.yml
  docs/
```

Отдельный `apps/bot` **не делаем** (один webhook на бота).

### 2.1 Переменные окружения

| Переменная | Назначение |
|------------|------------|
| `BOT_TOKEN` | Bot API |
| `BOT_SECRET_TOKEN` | Заголовок `X-Telegram-Bot-Api-Secret-Token` |
| `WEBAPP_URL` | HTTPS Mini App |
| `PUBLIC_API_URL` | HTTPS API (setWebhook, CORS) |
| `CORS_ORIGIN` | = `WEBAPP_URL` |
| `VITE_API_URL` | База API для фронта (build-time) |
| `JWT_SECRET` | Сессия |
| `JWT_TTL_SEC` | Например 86400; banned проверять **на каждый запрос** |
| `DATABASE_URL` | Postgres |
| `REDIS_URL` | Redis |
| `ADMIN_USER` / `ADMIN_PASS` | Basic auth `/admin/*` |
| `ADMIN_TELEGRAM_IDS` | Telegram user id → вкладка «Рассылка» в профиле Mini App |
| `TELEGRAM_WEBHOOK_PATH` | `/webhook/telegram` |
| `GAME_TIMEZONE` | `Europe/Moscow` |
| `DEV_ALLOW_MOCK_AUTH` | `1` только local: вход без Telegram |
| `STAGE_WEEK_SECONDS` | Staging: длина «недели» для крона (неделя за час) |
| `PORT` | API listen |
| `LOG_LEVEL` | pino |

Секреты не в git. `.env.example` без реальных токенов.

### 2.2 Telegram — жёсткие правила

- **initData:** HMAC по [доке WebApp](https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app); `auth_date` не старше 24h.
- HTTPS обязательно. Tunnel (Cloudflare / ngrok) в Phase 0 для теста с телефона.
- `ready()`, `expand()`, themeParams.
- Stars: в @BotFather включить payments / digital goods; `currency: "XTR"`, `provider_token: ""`.
- Invoice: `createInvoiceLink` → клиент `openInvoice`; колбэк paid/cancelled/failed → refetch `/me`.
- `pre_checkout_query` ответить **< 10 сек** (`ok` или отказ).
- `successful_payment`: идемпотентность UNIQUE(`telegram_payment_charge_id`).
- `refunded_payment`: откатить буст (см. CONCEPT).
- Payload инвойса ≤ 128 байт.
- `start_param` / `tgWebAppStartParam`: `ref_*`, `chat_*` (использовать с v2, парсить уже в auth с MVP — писать в `users.pending_start_param`).
- `/setdomain` на хост Mini App; Menu Button.

### 2.3 Webhook

- Один URL: `POST {PUBLIC_API_URL}{TELEGRAM_WEBHOOK_PATH}`.
- Local: long polling **или** tunnel на тот же handler. Не включать polling и webhook одновременно.
- Деплой: `setWebhook` + `secret_token`.
- Команды `/start`, `/help` и платежи — в `apps/api`.

### 2.4 Авторизация API

- `POST /auth/telegram` → JWT в `Authorization: Bearer`.
- Middleware: валидный JWT **и** `users.banned_at IS NULL`.
- CORS: только `CORS_ORIGIN`.
- Local без TG: `DEV_ALLOW_MOCK_AUTH` выдаёт тестового юзера.

### 2.5 Cron

- `node-cron` **внутри api**, lock в Redis (`SET nx px`), чтобы при двух репликах не дублировать снепшот.
- Jobs: снепшот недели (Пн 00:05 MSK или `STAGE_WEEK_SECONDS`); опционально expire-бустов (бусты и так проверяются по `expires_at`).

### 2.6 Конкурентность

- Начисление coins/xp/boost: транзакция Postgres, `SELECT ... FOR UPDATE` по `profiles`.
- Две вкладки: второй `sync` не должен начислить офлайн дважды (`last_sync_at` двигается в той же транзакции).

---

## 3. Роли (solo)

Продукт → API/БД → Web → деплой. Последовательно.

---

## 4. Дорожная карта

| Фаза | Ориентир | Содержание |
|------|----------|------------|
| 0 | 3–5 дн | Infra, tunnel, auth, webhook `/start`, заглушка UI |
| MVP | 10–12 дн | Клик, sync, саммари, автоклик, 1 SKU, HTTPS |
| v1 | 8–10 дн | Combo (server cadence), квесты, топ, admin, `game_config` |
| v1.5 | 6–8 дн | Streak, сундуки, день ×2, SKU ×2 и offline_full |
| v2 | 8–10 дн | Реферал, кланы |
| v2.5 | 10–12 дн | Сезоны, Pass |
| Pre-launch | 2–3 дн | Privacy, Terms, канал, COPY audit |

Суммарно порядка **7–9 недель** solo, если не параллелить дизайн/рекламу.

---

## 5. Phase 0 — фундамент (3–5 дней)

### 5.1 Задачи

- [ ] pnpm workspaces, ESLint, Prettier, TS strict
- [ ] docker-compose: postgres, redis, api
- [ ] nginx или `vite preview` + proxy; HTTPS tunnel
- [ ] @BotFather: имя **TapForge**, описание по COPY_GUIDE, domain, Menu Button, Stars
- [ ] grammY `/start` + WebApp-кнопка
- [ ] `POST /auth/telegram`, `GET /me`, `GET /health` (db + redis)
- [ ] Prisma: `users`, `profiles`; `telegram_id BigInt`
- [ ] `.env.example`
- [ ] Канал объявлений (создать), бот не обязан постить в Phase 0

### 5.2 DoD

Открытие из Telegram на телефоне → JWT → `/me` 200.

---

## 6. MVP — игра + один платёж (10–12 дней)

### 6.1 Игровой цикл

- [ ] `POST /game/click` — `count` 1–10; **сервер** считает coins/xp; Redis limit /sec и /min
- [ ] Кривая уровней в `packages/shared`
- [ ] `POST /game/sync` — офлайн + **автоклик ticks** (формулы CONCEPT)
- [ ] Клиент: heartbeat `sync` каждые 15–30с, пока экран открыт
- [ ] UI: клик, счёт, level bar, haptic light
- [ ] Саммари: `offline_earned` + `autoclick_earned` если > 0

### 6.2 Автоклик (`autoclick_2h`) — одна схема, без альтернатив

- Пока `user_boosts` SKU активен: кап каждую секунду на сервере, settle в `sync`.
- Не через `POST /game/click`.
- UI: бейдж + countdown `expires_at`.
- Повторная покупка: продление (CONCEPT).

### 6.3 Антифрод

- [ ] Резать `count` и частоту запросов (не client timestamps)
- [ ] `clicks_aggregate(user_id, hour, count)`
- [ ] `GET /me` отдаёт активные бусты

### 6.4 Монетизация

- [ ] seed `autoclick_2h` = 50 XTR; тексты инвойса по COPY_GUIDE
- [ ] `GET /shop`, `POST /shop/invoice` (строка `purchases` status=`pending` → payload id)
- [ ] webhook: pre_checkout, successful_payment, refunded_payment
- [ ] UI: карточка + `openInvoice`

### 6.5 DoD

HTTPS, 5–10 тестеров, ≥1 реальная покупка Stars (тест можно `refundStarPayment` вручную), замер D1.

---

## 7. v1 — удержание и рейтинг (8–10 дней)

### 7.1 Combo + haptic (#6)

- [x] Combo по **интервалу между успешными POST /game/click** (серверные часы). Окно 80–150 ms между запросами **не** требовать: запросы пачками; combo растёт, если rpm в человеческом коридоре, и сбрасывается при дырке > N мс **или** при слишком ровной машинной сетке.
- [x] Зафиксировать константы в shared + unit-тесты; не принимать `timestamps[]` с клиента как источник истины (можно игнорировать поле).
- [x] Cap ×10.0 на серии ~920; пауза сброса 1,75 s; haptic medium на клиенте при смене тира из ответа API (`combo_tier`).
- [x] Подозрительный паттерн → накопление, порог → `fraud_suspect`.

### 7.2 Квесты (#3)

- [x] 3 шаблона/день, сброс 00:00 MSK
- [x] `GET /quests/today`, `POST /quests/claim/:questId`
- [x] `daily_logins` для учёта входа; **activity_score** — `profile.streak_days` (CONCEPT)
- [x] `cosmetics`, `user_cosmetics`; `GET /cosmetics`
- [x] UI квестов

### 7.3 Топ (#10)

- [x] `game_config` (веса score, double_day — поле можно пустым до v1.5)
- [x] Расчёт score live + снепшот Пн 00:05 (или stage timer)
- [x] `GET /leaderboard/week?limit=50` без telegram_id
- [x] UI: бейджи, «как считается», блок приза (COPY_GUIDE)

### 7.4 Админ

- [x] `GET /admin/weekly-export?top=5` — id, username, score, флаги
- [x] `POST /admin/gift-log`
- [x] `POST /admin/users/:id/ban`, `.../fraud-flag`
- [x] Basic auth + по возможности IP allowlist

### 7.5 UI-навигация

Игра | Квесты | Топ | Магазин | Профиль

### 7.6 DoD

Stage: сжатая неделя → снепшот → export. Не ждать 7 календарных дней.

---

## 8. v1.5 — сочность + полный магазин (6–8 дней)

- [x] Streak: `streak_days`, `streak_last_date`; день засчитан если min-клики **или** 1 квест
- [x] Вехи 3/7/14/30 → косметика, огонь на кнопке
- [x] Сундуки: прогресс на сервере; `POST /game/chest/claim` идемпотентный
- [x] День ×2: `game_config.double_day_weekday` (среда); баннер; пост в канал вручную
- [x] SKU `mult_x2_1h`, `offline_full_8h` по формулам CONCEPT
- [x] `PATCH /me/cosmetics`
- [x] Профиль: экипировка

DoD: 3 дня теста — все бусты, сундук, streak.

---

## 9. v2 — виральность (8–10 дней)

- [x] `ref_{internalUserId}` в `start_param`; таблица `referrals` unique (referrer, referee)
- [x] Награда после 3 streak-дней друга; max 20 наград/мес на реферера
- [x] Нельзя реферить самого себя; награда только косметика
- [x] `GET /referral/link`
- [x] Кланы: мягкий join (`chat_*` или код); `GET /clan/me`, `POST /clan/join`, `POST /clan/leave`
- [x] Клановый score = сумма top-20 участников за неделю
- [x] `GET /leaderboard/clan`
- [x] Дисклеймер: членство в TG-чате не проверяем (позже `getChatMember`)

DoD: 2 тестовых чата + 1 реферал.

---

## 10. v2.5 — сезоны (10–12 дней)

- [x] `seasons`, `user_season_progress`, `season_tier_claims`
- [x] Season XP отдельно от уровня
- [x] Free / Premium; SKU `season_premium_{seasonId}`
- [x] `GET /season/current`, `POST /season/claim-tier`
- [ ] Опционально: 1 premium-сундук/нед (косметика)
- [x] DoD: сезон 48h в dev (`STAGE_SEASON_SECONDS`)

---

## 11. API

| Method | Path | Фаза |
|--------|------|------|
| POST | `/auth/telegram` | 0 |
| GET | `/me` | 0 |
| PATCH | `/me/cosmetics` | v1.5 |
| GET | `/cosmetics` | v1 |
| POST | `/game/click` | MVP |
| POST | `/game/sync` | MVP |
| POST | `/game/chest/claim` | v1.5 |
| GET | `/shop` | MVP |
| POST | `/shop/invoice` | MVP |
| GET | `/quests/today` | v1 |
| POST | `/quests/claim/:questId` | v1 |
| GET | `/leaderboard/week` | v1 |
| GET | `/leaderboard/clan` | v2 |
| GET | `/clan/me` | v2 |
| POST | `/clan/join` | v2 |
| POST | `/clan/leave` | v2 |
| GET | `/referral/link` | v2 |
| GET | `/season/current` | v2.5 |
| POST | `/season/claim-tier` | v2.5 |
| POST | `/webhook/telegram` | 0 |
| GET | `/admin/weekly-export` | v1 |
| POST | `/admin/gift-log` | v1 |
| POST | `/admin/users/:id/ban` | v1 |
| POST | `/admin/users/:id/fraud-flag` | v1 |
| GET | `/health` | 0 |

---

## 12. Схема БД (накопительно)

| Таблица | Фаза |
|---------|------|
| users, profiles | 0 |
| boost_catalog, user_boosts, purchases | MVP |
| clicks_aggregate | MVP |
| daily_quests_progress, daily_logins, cosmetics, user_cosmetics, game_config | v1 |
| weekly_activity, admin_gift_log | v1 |
| chest_state | v1.5 |
| referrals | v2 |
| clans, clan_members | v2 |
| seasons, user_season_progress, season_tier_claims | v2.5 |

Индексы: `users.telegram_id` UNIQUE; `purchases.telegram_payment_charge_id` UNIQUE WHERE NOT NULL; `user_boosts (user_id, sku)` для активных.

`game_config` с v1 (веса топа), не откладывать на v1.5.

---

## 13. Тестирование

| Тип | Что |
|-----|-----|
| Unit | offline, autoclick ticks, combo cadence, score, streak, boost extend |
| API | mock initData, rate limit, payment idempotency, refund, chest once, double-sync |
| Ручное | iOS и Android Telegram, реальные Stars + refund |
| E2E | Playwright + mock auth (после v1) |

---

## 14. Наблюдаемость и ops

- [ ] pino + request id
- [ ] Метрики: payment fail, click 429, sync latency
- [ ] Бэкап Postgres daily
- [ ] **Runbook подарков (понедельник):**
  1. Дождаться cron снепшота
  2. `GET /admin/weekly-export?top=5`
  3. Пропуск banned / fraud
  4. Ручной GRAM
  5. `POST /admin/gift-log`
  6. Пост в канал без сумм
- [ ] Stars: баланс бота → вывод по правилам TG/Fragment **вручную**
- [ ] Тестовые покупки: `refundStarPayment` чтобы не жечь бюджет

---

## 15. Compliance перед публичным релизом

- [x] COPY_GUIDE: бот, Mini App, инвойсы, канал, реклама (см. PRE_LAUNCH.md)
- [x] `docs/PRIVACY.md`, `docs/TERMS.md` — ссылка в профиле и `/help`
- [x] Нет withdraw / курса / гарантии GRAM (UI + legal)
- [x] Только XTR (Stars в магазине)
- [x] Храним минимум: telegram_id, username, игровой прогресс (privacy)

Privacy/Terms **черновик** можно в Phase 0, обязательны к публичному трафику.

---

## 16. Риски

| Риск | Митигация |
|------|-----------|
| Два webhook | Один процесс grammY |
| Автоклик «для галочки» | Только server ticks в sync |
| Combo с клиента | Игнор client timestamps |
| Рассинхрон пт/вс по GRAM | Снепшот Пн 00:05, выдача в Пн |
| Двойной sync | FOR UPDATE + last_sync_at |
| Кланы без чата | Дисклеймер; later getChatMember |
| Нет sandbox Stars | Реальные Stars + refund |
| Redis down | Rate limit fail-closed на click (503), не fail-open |
| Basic auth админки | Сложный пароль, не светить в интернет без HTTPS |

---

## 17. Старт (порядок)

1. Monorepo + Docker + Prisma
2. Fastify + grammY + tunnel HTTPS
3. Auth + `/me`
4. click + sync + саммари + heartbeat
5. Автоклик + invoice + payment
6. Дальше v1 → v2.5, не тащить сезоны в MVP

---

## 18. Сознательно не делаем (пока)

- Автовыплаты GRAM, кошелёк, API переводов
- Энергия/stamina (достаточно rate limit)
- Фиат, карты, P2P
- Unity, сторы Apple/Google
- A/B цен до живых метрик
- Проверка `getChatMember` в v2
- Пользовательский часовой пояс

---

*2.0 → 2.1: календарь подарков Пн; одна схема автоклика; combo без client time; env/cron/refund/CORS/mock auth; game_config в v1; clan leave; сжатая неделя в stage.*

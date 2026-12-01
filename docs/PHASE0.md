# Phase 0 — как запустить

## 1. Инфраструктура

```powershell
cd c:\progect\Clicker
copy .env.example .env
# Файл .env в **корне** Clicker. DATABASE_URL → 127.0.0.1:**5433** (см. docker-compose).

docker compose up -d postgres redis
```

## 2. Зависимости и БД

```powershell
pnpm install
pnpm --filter @tapforge/shared build
pnpm db:push
pnpm db:generate
```

## 3. Разработка

```powershell
pnpm dev
```

- API: http://localhost:3000/health
- Web: http://localhost:5173 (mock auth, если не в Telegram)

## 4. Telegram (на твоей стороне)

1. @BotFather: создать бота **TapForge**, описание по COPY_GUIDE.
2. В `.env`: `BOT_TOKEN=...`, `USE_POLLING=1` для локальной разработки.
3. Mini App URL — HTTPS tunnel (Cloudflare Tunnel / ngrok) на `5173` и API на `3000`.
   Пока `WEBAPP_URL` на `http://`, `/start` **не** шлёт кнопку WebApp (Telegram её отклонит). В боте будет текстовая подсказка.
4. BotFather: **Menu Button** → URL Mini App, **/setdomain** на домен tunnel.
5. В `.env`: `WEBAPP_URL`, `PUBLIC_API_URL`, `CORS_ORIGIN`, `VITE_API_URL` на HTTPS tunnel.
6. Для прод webhook: `USE_POLLING=0`, `setWebhook` на `{PUBLIC_API_URL}/webhook/telegram`.

## Что уже сделано в коде (Phase 0)

- [x] Monorepo: `apps/api`, `apps/web`, `packages/shared`
- [x] Prisma: `users`, `profiles`
- [x] API: `POST /auth/telegram`, `GET /me`, `GET /health`
- [x] Проверка `initData` + JWT; mock-auth (`DEV_ALLOW_MOCK_AUTH=1`)
- [x] grammY: `/start`, `/help`, кнопка Web App; polling если `USE_POLLING=1`
- [x] Web: auth + игровой экран (кузница)
- [x] `docker-compose.yml`, `.env.example`

## DoD — осталось на твоей машине

- [ ] Запустить **Docker Desktop** → `docker compose up -d postgres redis` → `pnpm db:push`
- [ ] `pnpm dev` → `GET /health` → `ok`
- [ ] Браузер http://localhost:5173 → mock → профиль
- [ ] В `.env` указать `BOT_TOKEN`, tunnel HTTPS → Telegram → `/me` 200
- [ ] `/start` в боте → «Играть»
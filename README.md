# TapForge

Telegram Mini App — кликер с streak, combo, квестами, сезонами. Монетизация через Telegram Stars.

## Документация

- [Дизайн (Bang Studio → TapForge)](./docs/DESIGN.md)
- [Концепция](./docs/CONCEPT.md)
- [План разработки](./docs/DEV_PLAN.md)
- [Гайд по текстам](./docs/COPY_GUIDE.md)

## Статус

## MVP (игра + 1 буст)

См. [docs/MVP.md](./docs/MVP.md). Запуск как Phase 0.

## Phase 0

Каркас monorepo готов. Запуск: [docs/PHASE0.md](./docs/PHASE0.md).

```powershell
docker compose up -d postgres redis
pnpm install
pnpm --filter @tapforge/shared build
pnpm db:push
pnpm dev
```
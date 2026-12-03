# Колесо фортуны и кейсы

Версия: 1.0 · 2026-12-03

## Правила

- **Карусель Лавки:** слайды «Колесо» и «Кейсы» первыми, затем витрина Stars/подарков.
- **Welcome-кейс:** бесплатно **раз в игровые сутки** (MSK), `welcome_case_opened_at` = последнее открытие; `isWelcomeCaseAvailableToday`.
- **Платно за 💎:** колесо **3** 💎, стандарт-кейс **8** 💎.
- **UI:** горизонтальная рулетка при открытии (`CaseOpenRoulette` + `buildCaseRouletteSequence`).
- Монеты **ежедневного** кейса — **60 000** / **120 000** (`LOOT_WELCOME_CASE_COINS_*`).
- Монеты **клубного** кейса — **120 000** / **350 000** (`LOOT_CASE_COINS_LOW` / `HIGH`).
- Выпадение **voucher** = заявка в `loot_wins`, выдача оператором (как PRIZE_CATALOG). UI: `LootPrizeReveal` + заглушка вывода.

## API

- `GET /loot/status`
- `POST /loot/spin-wheel`
- `POST /loot/open-case` `{ caseId: "welcome" | "standard" }`

## Таблицы

`packages/shared/src/loot.ts` — веса сегментов и кейсов.
# Колесо фортуны и кейсы

Версия: 1.0 · 2026-12-03

## Правила

- **Карусель Лавки:** слайды «Колесо» и «Кейсы» первыми, затем витрина Stars/подарков.
- **Welcome-кейс:** 1 раз на аккаунт (`welcome_case_opened_at`).
- **Платно за 💎:** колесо **3** 💎. Стандарт-кейс **0** 💎 (временно бесплатно, см. `LOOT_CASE_STANDARD_COST_DIAMONDS`).
- **UI:** горизонтальная рулетка при открытии (`CaseOpenRoulette` + `buildCaseRouletteSequence`).
- Выпадение **voucher** = заявка в `loot_wins`, выдача оператором (как PRIZE_CATALOG).

## API

- `GET /loot/status`
- `POST /loot/spin-wheel`
- `POST /loot/open-case` `{ caseId: "welcome" | "standard" }`

## Таблицы

`packages/shared/src/loot.ts` — веса сегментов и кейсов.
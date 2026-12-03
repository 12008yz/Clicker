# Бриллианты, лавка и задания в кузнице

Версия: 1.0 · 2026-03-19

## Решения

- Валюта `diamonds` на `profiles`, в `MeResponse.profile`.
- Обмен монет → бриллианты через API; курс: `COINS_PER_DIAMOND` в `packages/shared` (старт **10 000** монет = 1 бриллиант).
- Витрина подарков / Stars / GRAM — карусель + SKU «скоро», **без выдачи** (CONCEPT).
- Season Pass только во вкладке «Сезон» в модалке заданий на кузнице.
- Вкладка «Награды» → карусель + блок обмена.

## API

- `POST /exchange/coins-for-diamonds` body `{ count: 1..100 }` → `{ diamondsMinted, coinsSpent, profile }`.
- Ошибки: `insufficient_coins`, `invalid_body`.

## UI

- HUD кузницы: чип бриллиантов.
- FAB слева: задания; справа: усиления.
- `RewardsScreen`: карусель `REWARD_SHOWCASE_SLIDES`, обмен, disabled «на бриллианты».
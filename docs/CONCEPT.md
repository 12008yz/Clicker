# TapForge — продуктовая концепция (источник правды)

Версия: **2.1**

## Одна строка

Казуальный кликер в Telegram: кликаешь, качаешься, покупаешь бусты за Stars; самым активным команда **иногда** дарит подарки (в т.ч. GRAM) **вручную**, без вывода и фиксированного курса.

## Десять игровых фич → фаза релиза

| # | Фича | Фаза | Примечание |
|---|------|------|------------|
| 1 | Streak-огонь | v1.5 | Вехи 3/7/14/30, визуал на кнопке |
| 2 | Сундуки | v1.5 | Только косметика / мини-буст |
| 3 | Ежедневные квесты | v1 | 3 в день |
| 4 | Кланы по чату | v2 | Top-20 в зачёт клана |
| 5 | Сезоны + Pass | v2.5 | Stars только на premium track |
| 6 | Combo + haptic | v1 | Серверный антибот, **без доверия к client timestamps** |
| 7 | День ×2 | v1.5 | Фиксированный weekday (среда) |
| 8 | Реферал | v2 | Награда после 3d streak друга |
| 9 | Офлайн-саммари | MVP | Модалка при `sync` |
| 10 | Прозрачный топ | v1 | Бейджи + activity_score |

## Монетизация (Stars)

| SKU | Цена | Фаза | Эффект |
|-----|------|------|--------|
| `autoclick_2h` | 50 | MVP | Пока буст активен — сервер капает очки (см. формулы) |
| `mult_x2_1h` | 30 | v1.5 | ×2 к кликам, автоклику и офлайну **в окне действия** |
| `offline_full_8h` | 20 | v1.5 | **Оффлайн фарм**: пассив без энергии (100% / база 4% ставки тапа/с) |
| `offline_energy_8h` | 75 | v1.5 | **Оффлайн: энергия** — в простое тратит энергию, до 1 тапа/с (полная ставка) |
| `energy_regen_x3_2h` | 39 | v1.5 | Реген энергии ×3 |
| `energy_cap_x2_2h` | 44 | v1.5 | Лимит энергии ×2, +500 при покупке |
| `season_premium_{id}` | 99 | v2.5 | Premium track сезона |

Вывод Stars оператором: Fragment / правила Telegram — **вне кода**.

### Правила бустов (зафиксировать в коде)

- Один активный буст **на SKU**. Повторная покупка того же SKU **продлевает** `expires_at` (не стакается двумя множителями).
- Разные SKU **совместимы** (автоклик + ×2).
- Возврат Stars: обработать `refunded_payment` → снять/укоротить буст, не удалять `purchases`.
- Инвойс: `currency: XTR`, `provider_token: ""`, payload ≤ 128 байт = внутренний `purchaseId`.

## GRAM (только операции, не в коде)

**Календарь недели (MSK, Europe/Moscow):**

| Событие | Когда |
|---------|--------|
| Игровая неделя рейтинга | Пн 00:00:00 → Вс 23:59:59 |
| Снепшот `weekly_activity` | **Пн 00:05** (неделя уже закрыта) |
| Ручные подарки | **Пн после снепшота** (операционный день) |
| Пост в канал | После отправки, без сумм и курса |

Пятница из ранней концепции **не используется**: иначе снепшот в вс и раздача в пт смотрят на разные недели.

- Топ-**5** по `activity_score` за закрытую неделю, минус `banned` / `fraud_suspect`.
- Перевод вручную. Ориентир суммы — на усмотрение оператора (не в UI).
- В приложении: нет кнопки вывода, нет курса, нет гарантии.
- После отправки: `admin_gift_log`.

## Формулы (ядро, `packages/shared`)

Время сервера **только**. Клиентские timestamps **не влияют** на баланс.

```text
online_rate     = base_click_value * combo_mult * x2_mult * double_day_mult
offline_rate    = online_rate_без_combo * offline_pct   # combo не капает офлайн
offline_pct     = 1.0 если active offline_full, иначе 0.04 (OFFLINE_PCT_DEFAULT)
offline_cap     = 4 часа за один sync (длительность буста до 8 ч)
offline_earned  = offline_rate * seconds   # seconds из offlineSyncSeconds, без комбо
offline_energy  = при active offline_energy_8h: симуляция 1 тап/с + реген энергии (приоритет над пассивным offline_full)

autoclick       = пока expires_at > now:
                  ticks = floor((now - last_autoclick_at) / AUTOCLICK_INTERVAL)
                  coins += ticks * autoclick_per_tick * x2 * double_day
                  last_autoclick_at += ticks * interval
                  cap ticks за один sync (анти-взрыв)

click_batch     = count (1..10) * online_rate
                  combo_mult считается по интервалам **между запросами** на сервере,
                  не по массиву дат с клиента
```

`AUTOCLICK_INTERVAL` = 1s (или 500ms) — константа в shared. Начисление при каждом `POST /game/sync` (клиент шлёт heartbeat каждые 15–30с, пока Mini App открыт) и при следующем входе.

## Недельный activity_score

Веса в `game_config` (таблица с **v1**, не с v1.5).

```text
score =
  w_clicks * valid_clicks
+ w_quests * quest_points
+ w_streak * min(streak_days, streak_cap)
+ w_combo  * combo_earned_points
# fraud_suspect или banned → score = 0 для приза и weekly-export
# экран «Топ» в приложении считает очки по активности (fraud виден в списке, приз недоступен)
```

Публичный лидерборд **не отдаёт** `telegram_id`, только display name / username.

## Часовой пояс

- Игровой день, квесты, streak: **Europe/Moscow**.
- Пользовательский TZ — не в MVP–v2.5.

## Запрещённая подача

См. [COPY_GUIDE.md](./COPY_GUIDE.md).

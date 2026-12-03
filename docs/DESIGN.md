# TapForge — дизайн (референс Bang Studio)

**Источник:** [Tap Game: Telegram Clicker](https://dribbble.com/shots/24557514-Tap-Game-Telegram-Clicker) — Bang Studio ✪  
Превью: `https://cdn.dribbble.com/userupload/15703125/file/original-c77ca9b466141c1ec14f50a402484843.png`

Используем **композицию и стиль**, не копируем тексты «earn / crypto» и не копируем ассеты 1:1 (авторские права).

---

## Что берём у Bang Studio

| Элемент | Как у рефа | У TapForge |
|---------|------------|------------|
| Фон | Глубокий тёмный градиент (фиолет/синий → чёрный) | **Forge Night** — тёмный + тёплое ядро (янтарь) |
| Фокус | Крупная зона тапа по центру, «персонаж / объект» | **Кузнец-чип** — SVG-слои (голова-чип, торс, молот, наковальня, стадии 1–3) |
| Верх | Баланс, уровень, мини-аватар | Монеты, уровень, streak-плашка (позже) |
| Низ | Tab bar 5 иконок | Кузница · Усиления · Награды · Друзья · Шахта |
| Карточки | Скругление 16–24px, лёгкое свечение | Магазин, бусты, модалки |
| Акцент | Неон (розовый/фиолет/голубой) | **#FF9F43** янтарь + **#7B61FF** вторичный |
| Фидбек | Плюс-числа от тапа, пульс кнопки | Combo-tier, haptic (TMA) |

---

## Design tokens (CSS)

```css
--bg-0: #0a0a12;
--bg-1: #12121f;
--bg-card: rgba(255, 255, 255, 0.06);
--stroke: rgba(255, 255, 255, 0.1);

--accent: #ff9f43;
--accent-glow: rgba(255, 159, 67, 0.45);
--secondary: #7b61ff;

--text: #f4f4f8;
--text-muted: #8b8ba3;

--radius-sm: 12px;
--radius-lg: 20px;
--radius-pill: 999px;

--font: "Segoe UI", system-ui, sans-serif;
--tap-size: min(72vw, 280px);
```

Поддержка **Telegram theme**: при наличии `themeParams` подмешиваем `--tg-theme-*` как fallback для текста и фона (как сейчас в `index.css`).

---

## Экраны MVP (в стиле Bang)

### 1. Главная — «Игра»

```
┌─────────────────────────┐
│  ⚡ Forge    Lv.3   🪙 12.4K │  ← компактный header
├─────────────────────────┤
│                         │
│      ╭─────────╮        │
│      │  🔥 TAP   │        │  ← круг / наковальня, glow accent
│      ╰─────────╯        │
│     +12  combo x1.2     │  ← опционально с v1
│                         │
├─────────────────────────┤
│ ▓▓▓▓▓▓▓░░░  XP          │  ← level bar
├─────────────────────────┤
│ ⚒️  🛒  🎁  👥  ⛏      │  ← bottom nav
└─────────────────────────┘
```

### 2. Магазин

- Вертикальный список **карточек-бустов** (иконка слева, название, таймер если активен, цена в Stars справа).
- Кнопка CTA: заполненная **accent**, full width на мобиле (как в кейсах TG).

### 3. Топ

- Список с **бейджами** (Bang-стиль: аватар-круг + имя + score).
- Блок «Приз за активность» — карточка с muted текстом (COPY_GUIDE).

### 4. Профиль

- Рамка / титул (косметика позже), кнопка «Правила», без GRAM/вывода.

---

## Анимации (лёгкие, без тяжёлого 3D)

- Тап: `scale(0.96)` 80ms → `scale(1)`.
- Искры: 3–5 частиц `translateY` + `opacity` (CSS или canvas-lite).
- Автоклик: пульс кольца вокруг кнопки (`box-shadow` keyframes).
- Офлайн-саммари: модалка снизу (sheet), как у Bang-мобайл.

---

## Чего **не** делаем (в отличие от многих шотов Bang)

- Надписи Earn, To earn, Withdraw, Wallet.
- Золотые монеты «крипто-обещание» в хедере — только **игровые очки**.
- Клон маскота/арта с Dribbble — свой **forge mark** (молот + искра).

---

## Стек UI в коде

| Этап | Решение |
|------|---------|
| Phase 0 / MVP | Свой CSS + tokens, TMA `themeParams` |
| v1+ | Подключить [@telegram-apps/telegram-ui](https://github.com/telegram-mini-apps-dev/TelegramUI) для Cell, Button, Tabbar — визуал оставить Forge |

---

## Доп. рефы (Figma Community)

- [Game Management App UI Kit](https://www.figma.com/design/DHkmolPSWtBfN9FwLl0dQS/) — панели ресурсов, чипы валют, объёмные бары.
- [Mobile Game UI kit](https://www.figma.com/design/5uSMLs2sneae9mExgsVYUt/) — HUD, кнопки с «глубиной», подсветка арены.

Переносим **паттерны** (не ассеты 1:1) поверх **Forge Night**: янтарь + фиолет, главный экран первым.

---

## Связанные рефы той же студии (если понадобится)

- [Telegram Game - Design UX/UI](https://dribbble.com/search/clicker-game-ui) — полный flow.
- **Game UI KIT - Telegram App** — компоненты для Figma → перенос токенов в CSS.

---

## Следующий шаг в разработке

1. `apps/web/src/styles/tokens.css` + shell с bottom nav (Bang layout).
2. MVP: главный экран тапа в этом стиле.
3. Позже: Figma-фрейм «TapForge Main» по этому файлу (опционально).

*Версия: 1.0 — направление Bang Studio → TapForge Forge Night.*
# Economy Exchange Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ужесточить заработок монет и чеканку бриллиантов по spec `2026-12-03-economy-exchange-design.md`.

**Architecture:** Константы в `packages/shared`; недельный кап на `Profile` в API; фронт читает `/exchange/limits`.

**Tech Stack:** Prisma, Fastify, React.

## Global Constraints

- `COINS_PER_DIAMOND` = 50_000
- `EXCHANGE_DIAMONDS_MAX_PER_REQUEST` = 10
- `EXCHANGE_DIAMONDS_WEEKLY_CAP` = 50
- `OFFLINE_PCT_DEFAULT` = 0.3, `OFFLINE_CAP_MS` = 4h
- Quest rewards 90 / 120 / 72

---

- [x] Shared constants + `PRIZE_CATALOG` + tests
- [x] Prisma profile fields + exchange service + routes
- [x] Web: limits fetch, slider cap, copy
# Pre-launch — compliance (черновик)

## Сделано в коде

- [x] `docs/PRIVACY.md`, `docs/TERMS.md` (развёрнутые черновики)
- [x] Единый текст в `packages/shared/src/legal.ts` + `GET /legal/:doc`
- [x] Профиль: ссылки + оверлей `#legal/privacy` / `#legal/terms`
- [x] Бот `/help`: Stars, запрет вывода, ссылки на legal в Mini App
- [x] COPY: квест «Собери 250 монет» (было «Заработай»)
- [x] `SUPPORT_CONTACT` в env (опционально)

## Операции (вручную перед трафиком)

- [ ] Деплой на VPS: [DEPLOY_REG.RU.md](./DEPLOY_REG.RU.md) (снять старый бот, webhook, nginx)
- [ ] @BotFather: описание по COPY_GUIDE, domain HTTPS, Menu Button, Stars
- [ ] Канал объявлений + первый пост (COPY_GUIDE)
- [ ] Прописать `SUPPORT_CONTACT` (например `@your_support`)
- [ ] Пройти UI: нет слов из раздела «Запрещено» в COPY_GUIDE
- [ ] Юрист/редактор: финал PRIVACY + TERMS (сейчас черновик)

## Проверка

```powershell
pnpm build
pnpm test
# Открой профиль → ссылки legal
# Профиль → legal (без привязки к чужому домену)
curl http://localhost:3000/legal/privacy
```
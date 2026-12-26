# Prod ops

Деплой пока не настроен: добавь Caddy/systemd/CI deploy под конкретный хост.

Ориентир стека продакшена — `62tattoo-web`:

- uvicorn на localhost
- Caddy: `/api` → backend, SPA из `frontend/dist`
- systemd unit для API
- `POTYK_MU_ENV=prod`, свой `POTYK_MU_JWT_SECRET`
- bootstrap admin на prod выключен

Пока деплой не настроен, CI гоняет только QA и сборку фронта.

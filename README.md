# potyk-mu-web

Локальный веб-плеер: слушать музыку с компьютера.

Сейчас в репозитории каркас FastAPI + Vue 3 + PrimeVue (логин, JWT, пример CRUD). Сам плеер ещё предстоит собрать поверх этого каркаса.

## Быстрый старт (Windows)

```powershell
.\setup-tools.bat
.\setup-deps.bat
.\start.bat
```

`setup-tools.bat` ставит Node.js LTS (≥22) и uv. Python 3.14 подтягивается через uv.

- UI: http://127.0.0.1:5173/
- API docs: http://127.0.0.1:8000/docs
- Локальный вход: **`admin` / `admin`**

Вручную:

```powershell
# терминал 1
cd backend
uv run uvicorn potyk_mu_api.main:app --reload --host 127.0.0.1 --port 8000

# терминал 2
cd frontend
npm run dev
```

## Стек

| Часть | Технологии |
|-------|------------|
| Backend | Python 3.14, uv, FastAPI, Uvicorn, SQLAlchemy 2, SQLite, Alembic, JWT |
| Frontend | Vite, TypeScript, Vue 3, PrimeVue 4, Pinia, openapi-ts |
| QA | ruff, mypy, pytest, pip-audit, Biome, vue-tsc, Vitest, lefthook, GitHub Actions |

## Полезные команды

```powershell
# backend QA
cd backend
uv run ruff check .
uv run ruff format --check .
uv run mypy src
uv run pytest

# frontend QA
cd frontend
npm run qa

# после изменения API
cd frontend
npm run openapi:sync
```

## Что уже есть

- Логин/пароль, JWT, bootstrap `admin`/`admin` только при `POTYK_MU_ENV=local`
- Пример CRUD `/api/items` + страница «Записи» — временный каркас до сущностей плеера
- Миграции Alembic, тесты, generated API client
- Скрипты `setup-tools.bat` / `setup-deps.bat` / `start.bat`

## Структура

```
backend/src/potyk_mu_api/   # FastAPI app
backend/alembic/            # миграции
backend/tests/
frontend/src/views/         # страницы
frontend/src/stores/        # Pinia
frontend/src/api/           # generated openapi-ts (не править руками)
scripts/setup.ps1           # зависимости без pause (для агента)
setup-tools.bat
setup-deps.bat
start.bat
```

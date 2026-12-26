# potyk-mu-web

Локальный веб-плеер: слушать музыку с компьютера.

## Цель продукта

Веб-приложение для прослушивания локальной музыки: открыть в браузере на этом компьютере и играть треки с диска. Сейчас стоит каркас шаблона (логин + пример `items`); домен плеера ещё не реализован.

## Платформа

- Разработка на **Windows** (PowerShell, пути вида `C:\…`).
- Shell: в старом PowerShell нет `&&` — команды разделяй через `;` или отдельные вызовы.
- Line endings: в git — **LF** (см. корневой `.gitattributes`: `* text=auto eol=lf`).
- Frontend: Biome ждёт LF (`frontend/biome.json` → `formatter.lineEnding: "lf"`). CRLF ломает `npm run lint` и pre-push QA.
- Не меняй `git config` ради line endings; если файлы приехали с `␍`, нормализуй содержимое в LF.
- Pre-push (lefthook) гоняет QA по **рабочему дереву** — перед push убери/stash несвязанный WIP.

## Стек

### Backend (`backend/`)

- Python **3.14**
- **uv** — пакетный менеджер и runner
- **FastAPI** + Uvicorn
- **SQLAlchemy 2** + **SQLite** + **Alembic**
  - По умолчанию: `{POTYK_MU_DATA_DIR}/potyk-mu.db` (дефолт `POTYK_MU_DATA_DIR` — `backend/data`)
  - Переопределение: `POTYK_MU_DATABASE_PATH` или полный `POTYK_MU_DATABASE_URL`
  - При старте: `alembic upgrade head` + bootstrap admin только при `POTYK_MU_ENV=local`, если `users` пуста
  - Миграции: `backend/alembic/versions/`; новая: `uv run alembic revision --autogenerate -m "..."`, затем правка и `uv run alembic upgrade head`
  - Legacy: если таблица уже есть от старого `create_all`, а `alembic_version` нет — при старте один раз `stamp` `0001_create_users`
- **JWT** (`PyJWT`) + **bcrypt** — логин/пароль; Bearer-токен на всех `/api/*` кроме `/api/health` и `/api/auth/login`
- Данные приложения: SQLite в `backend/data` (каталог в `.gitignore`)

#### Auth / users

- Таблица `users`: `login`, `password_hash`, `is_active`, `is_admin`, `created_at`
- `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`
- `POTYK_MU_ENV`: `local` | `prod` (дефолт **`prod`**). Bootstrap admin только при `local`
- Bootstrap первого пользователя при пустой таблице и `POTYK_MU_ENV=local`: `POTYK_MU_BOOTSTRAP_LOGIN` / `POTYK_MU_BOOTSTRAP_PASSWORD` (дефолт `admin` / `admin`)
- Секрет JWT: `POTYK_MU_JWT_SECRET` (сменить вне локалки)

#### Пример домена

- Таблица `items`, API `/api/items` — учебный CRUD, скоуп по `user_id`
- Замени на сущности плеера (треки, плейлисты, библиотека), когда появится первая настоящая модель; не тащи `items` в прод без нужды

QA:

- `uv run ruff check .` — в т.ч. security (`S`, flake8-bandit); в `tests/**` игнор `S101`
- `uv run ruff format --check .`
- `uv run mypy src`
- `uv run pytest`
- `uv run pip-audit` — CVE в Python-зависимостях (pre-push / CI)

Запуск:

```bash
cd backend
uv run uvicorn potyk_mu_api.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend (`frontend/`)

- **Vite** + **TypeScript** + **Vue 3**
- **PrimeVue 4** + `@primeuix/themes` (не PrimeVue 5 — там платная лицензия)
- **Pinia**
- **openapi-ts** (`@hey-api/openapi-ts`) — клиент из `openapi.json`
- Auth: страница `/login`, Pinia `stores/auth`, router guard, Bearer из `localStorage` (`potyk_mu_auth_token`)
- После логина: `/` → `/items`; пример списка на `/items`
- Dev-proxy: `/api` → `http://127.0.0.1:8000`

QA:

- `npm run typecheck` — vue-tsc
- `npm run lint` — Biome
- `npm run test` — Vitest
- `npm run qa` — typecheck + lint + test + `npm audit --audit-level=high`

Запуск:

```bash
cd frontend
npm run dev
```

После изменения API:

```bash
npm run openapi:sync
```

#### Локальная БД и тест UI

- `setup-deps.bat` / `scripts/setup.ps1` вызывают `uv run potyk-mu-init-db`: миграции до head + bootstrap-пользователь. На новой машине с `POTYK_MU_ENV=local` база с `admin` / `admin` создаётся уже при сетапе.
- Если `users` пуста и `POTYK_MU_ENV=local`, бэк при старте тоже bootstrap'ит.
- Для теста UI на локалке: **`admin` / `admin`**.
- Вручную: `cd backend; uv run potyk-mu-init-db`.

### Инфра

- **Lefthook** — pre-commit (ruff/biome) + pre-push (полный QA, включая pip-audit / npm audit)
- **GitHub Actions** — `.github/workflows/ci.yml`: QA backend/frontend + build фронта. Деплой пока не настроен (`ops/README.md`)
- **Dependabot** — `.github/dependabot.yml`
- **`start.bat`** — бек + фронт + открытие браузера
- **`scripts/setup.ps1`** — агентский сетап без pause

## Как добавлять фичу

1. ORM-модель + Alembic revision.
2. Pydantic schemas + service-модуль + роуты в `main.py` с явным `operation_id`.
3. `npm run openapi:sync`.
4. Pinia store + Vue page + пункт в `App.vue` / router.
5. Pytest на API и Vitest на store.
6. QA backend + frontend.

## Структура

```
backend/src/potyk_mu_api/   # FastAPI app
  db.py                     # SQLAlchemy engine / session / run_migrations
  init_db.py                # CLI potyk-mu-init-db
  user_model.py             # ORM User
  item_model.py             # пример ORM Item
  auth.py                   # JWT, login/me/logout, bootstrap
  items.py                  # пример CRUD
backend/alembic/
backend/tests/
frontend/src/views/
frontend/src/stores/
frontend/src/api/           # generated openapi-ts (не править руками)
```

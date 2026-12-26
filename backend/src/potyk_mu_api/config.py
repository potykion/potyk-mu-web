from pathlib import Path
from typing import Literal, Self

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# local — dev/setup; prod — дефолт (безопасный: без auto-admin).
Environment = Literal["local", "prod"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="POTYK_MU_", env_file=".env")

    # Окружение: bootstrap admin только при local. По умолчанию prod.
    env: Environment = "prod"
    data_dir: Path = Path(__file__).resolve().parents[2] / "data"
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    # SQLite: по умолчанию {data_dir}/potyk-mu.db.
    # Переопределение: POTYK_MU_DATABASE_PATH или полный POTYK_MU_DATABASE_URL.
    database_path: Path | None = None
    database_url: str | None = None
    jwt_secret: str = "dev-insecure-change-me-to-32b-min"  # noqa: S105
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 14  # 14 дней
    # Первый пользователь при пустой таблице users (только POTYK_MU_ENV=local).
    bootstrap_login: str = "admin"
    bootstrap_password: str = "admin"  # noqa: S105
    # В тестах выключается через monkeypatch / POTYK_MU_AUTH_REQUIRED=false.
    auth_required: bool = True
    # Дефолтный каталог аудио, пока путь не сохранён в настройках.
    default_music_dir: Path = Path(r"E:\Users\GANSOR\Music")

    @model_validator(mode="after")
    def _derive_db_paths(self) -> Self:
        if self.database_url:
            if self.database_path is None and self.database_url.startswith("sqlite:///"):
                raw = self.database_url.removeprefix("sqlite:///")
                if raw and not raw.startswith(":memory:"):
                    self.database_path = Path(raw)
        else:
            path = (
                self.database_path
                if self.database_path is not None
                else self.data_dir / "potyk-mu.db"
            )
            self.database_path = path
            self.database_url = f"sqlite:///{path.resolve().as_posix()}"
        return self


settings = Settings()

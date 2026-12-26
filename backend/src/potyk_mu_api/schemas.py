from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    login: str = Field(min_length=1, description="Логин")
    password: str = Field(min_length=1, description="Пароль")


class AuthUser(BaseModel):
    id: int
    login: str
    is_admin: bool = Field(default=False, description="Админ")


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"  # noqa: S105
    user: AuthUser


class AppSettings(BaseModel):
    music_dir: str = Field(description="Абсолютный путь к каталогу с аудио")


class AppSettingsUpdate(BaseModel):
    music_dir: str = Field(min_length=1, max_length=1024, description="Абсолютный путь к каталогу")


class Track(BaseModel):
    id: str
    title: str
    artist: str | None = None
    filename: str
    media_type: str

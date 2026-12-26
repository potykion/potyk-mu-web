from sqlalchemy import String, Text
from sqlalchemy.orm import Mapped, mapped_column

from potyk_mu_api.db import Base


class AppSetting(Base):
    """Ключ-значение настроек приложения (путь к библиотеке и т.п.)."""

    __tablename__ = "app_settings"

    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    value: Mapped[str] = mapped_column(Text, nullable=False)

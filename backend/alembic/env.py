from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

# Import models so metadata is complete for autogenerate.
import potyk_mu_api.app_setting_model  # noqa: F401
import potyk_mu_api.item_model  # noqa: F401
import potyk_mu_api.user_model  # noqa: F401
from potyk_mu_api.config import settings
from potyk_mu_api.db import Base

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def _database_url() -> str:
    url = settings.database_url
    if not url:
        raise RuntimeError("POTYK_MU_DATABASE_URL / database path is not configured")
    return url


def run_migrations_offline() -> None:
    context.configure(
        url=_database_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        render_as_batch=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    configuration = config.get_section(config.config_ini_section) or {}
    configuration["sqlalchemy.url"] = _database_url()
    connectable = engine_from_config(
        configuration,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            render_as_batch=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()

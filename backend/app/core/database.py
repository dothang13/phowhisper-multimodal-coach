from typing import AsyncGenerator
from urllib.parse import urlparse, parse_qs, urlencode, urlunparse
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings


def _normalize_database_url(raw_url: str) -> tuple[str, dict]:
    """
    Chuẩn hóa DATABASE_URL cho SQLAlchemy Async (hỗ trợ Neon / Supabase / Render):
    - Tự động chuyển 'postgres://' hoặc 'postgresql://' sang 'postgresql+asyncpg://'.
    - Chuyển 'sslmode=require' / 'ssl=require' sang connect_args={'ssl': 'require'}
      và loại bỏ các tham số libpq không tương thích với asyncpg (như channel_binding).
    """
    url = raw_url.strip()
    if url.startswith("postgres://"):
        url = "postgresql+asyncpg://" + url[len("postgres://"):]
    elif url.startswith("postgresql://"):
        url = "postgresql+asyncpg://" + url[len("postgresql://"):]

    if url.startswith("sqlite"):
        return url, {}

    parsed = urlparse(url)
    query_params = parse_qs(parsed.query, keep_blank_values=True)
    connect_args: dict = {}

    sslmode_vals = query_params.pop("sslmode", [])
    ssl_vals = query_params.pop("ssl", [])
    query_params.pop("channel_binding", None)

    if any(v.lower() in ("require", "verify-ca", "verify-full", "true") for v in sslmode_vals + ssl_vals):
        connect_args["ssl"] = "require"

    clean_query = urlencode({k: v[0] for k, v in query_params.items() if v})
    clean_url = urlunparse(parsed._replace(query=clean_query))
    return clean_url, connect_args


_db_url, _connect_args = _normalize_database_url(settings.DATABASE_URL)
_is_sqlite = _db_url.startswith("sqlite")
_engine_kwargs: dict = {
    "echo": False,
    "future": True,
}
if _connect_args:
    _engine_kwargs["connect_args"] = _connect_args
if not _is_sqlite:
    _engine_kwargs["pool_pre_ping"] = True
    _engine_kwargs["pool_recycle"] = 1800

engine = create_async_engine(
    _db_url,
    **_engine_kwargs,
)

async_session_maker = async_sessionmaker(
    engine, class_=AsyncSession, expire_on_commit=False
)

class Base(DeclarativeBase):
    pass

async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with async_session_maker() as session:
        try:
            yield session
        finally:
            await session.close()

import os
import tempfile
import pytest_asyncio

# Cấu hình biến môi trường mặc định cho kiểm thử local (không phụ thuộc Docker /app hay Postgres)
_TESTS_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.dirname(_TESTS_DIR)
_PROJECT_ROOT = os.path.dirname(_BACKEND_DIR)
_TEST_DB_PATH = os.path.join(_TESTS_DIR, "test_suite.db").replace("\\", "/")

os.environ.setdefault("DATABASE_URL", f"sqlite+aiosqlite:///{_TEST_DB_PATH}")
os.environ.setdefault("UPLOAD_DIR", os.path.join(tempfile.gettempdir(), "pbl6_test_uploads"))
os.environ.setdefault("WEIGHTS_DIR", os.path.join(_PROJECT_ROOT, "weights"))
os.environ.setdefault("SCRIPTS_DIR", os.path.join(_PROJECT_ROOT, "scripts"))
os.environ.setdefault("TEMP_EVAL_DIR", os.path.join(tempfile.gettempdir(), "pbl6_test_eval"))

from app.core.database import engine, Base  # noqa: E402
from app.models import user, presentation, admin  # noqa: E402, F401


@pytest_asyncio.fixture(autouse=True)
async def setup_and_cleanup_database():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()

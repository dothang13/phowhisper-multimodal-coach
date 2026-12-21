import os
import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI

from app.core.config import settings
from app.core.database import engine, Base
from app.models import User, Presentation, AnalysisResult, SystemConfigRecord, SystemLogRecord  # noqa: F401
from app.core.seeder import seed_initial_users
from app.api.v1.router import api_router

logger = logging.getLogger("main")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Create database tables if they do not exist
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

        # Đảm bảo các cột mới và index tồn tại với DB đã tạo trước đó
        def _ensure_schema_and_indexes(sync_conn):
            from sqlalchemy import inspect, text
            insp = inspect(sync_conn)
            tables = set(insp.get_table_names())
            if "users" in tables:
                existing_cols = {col["name"] for col in insp.get_columns("users")}
                if "avatar_url" not in existing_cols:
                    sync_conn.execute(text("ALTER TABLE users ADD COLUMN avatar_url VARCHAR(512)"))
                if "target_wpm" not in existing_cols:
                    sync_conn.execute(text("ALTER TABLE users ADD COLUMN target_wpm INTEGER NOT NULL DEFAULT 145"))
                sync_conn.execute(text("CREATE INDEX IF NOT EXISTS ix_users_role ON users (role)"))
                sync_conn.execute(text("CREATE INDEX IF NOT EXISTS ix_users_is_active ON users (is_active)"))
            if "presentations" in tables:
                sync_conn.execute(text("CREATE INDEX IF NOT EXISTS ix_presentations_user_id ON presentations (user_id)"))
                sync_conn.execute(text("CREATE INDEX IF NOT EXISTS ix_presentations_scenario ON presentations (scenario)"))
                sync_conn.execute(text("CREATE INDEX IF NOT EXISTS ix_presentations_status ON presentations (status)"))
                sync_conn.execute(text("CREATE INDEX IF NOT EXISTS ix_presentations_created_at ON presentations (created_at)"))
                sync_conn.execute(text("CREATE INDEX IF NOT EXISTS ix_presentations_user_created ON presentations (user_id, created_at)"))
            if "analysis_results" in tables:
                sync_conn.execute(text("CREATE INDEX IF NOT EXISTS ix_analysis_results_presentation_id ON analysis_results (presentation_id)"))

        await conn.run_sync(_ensure_schema_and_indexes)

    # Ensure upload directories exist
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(os.path.join(settings.UPLOAD_DIR, "avatars"), exist_ok=True)
    os.makedirs(settings.TEMP_EVAL_DIR, exist_ok=True)

    # Seed initial demo accounts
    await seed_initial_users()

    # Prune old system logs (> 30 days or > 5000 rows)
    try:
        from app.services.system_service import prune_old_system_logs
        await prune_old_system_logs()
    except Exception as ex:
        logger.warning(f"System log pruning skipped: {ex}")

    # Recover interrupted PENDING / PROCESSING jobs from previous run
    try:
        from app.services.video_processor import recover_interrupted_presentations
        await recover_interrupted_presentations()
    except Exception as ex:
        logger.warning(f"Startup job recovery skipped: {ex}")

    # Optional pre-warm AI Engine (tắt mặc định để tránh spike RAM lúc boot trên máy chủ RAM thấp)
    if settings.AI_WARMUP_ON_STARTUP:
        def _warmup():
            try:
                from app.services.ai_engine_service import get_ai_engine
                get_ai_engine()
            except Exception as ex:
                logger.warning(f"AI Engine warm-up skipped or deferred: {ex}")

        asyncio.create_task(asyncio.to_thread(_warmup))

    yield
    # Shutdown
    await engine.dispose()

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# Set CORS origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure upload directory exists
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

# Include Routers
app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
        "project": settings.PROJECT_NAME,
        "version": "1.0.0"
    }

import uuid
import logging
from typing import Optional
from datetime import datetime, timedelta
from sqlalchemy import select, delete, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import async_session_maker
from app.models.admin import SystemConfigRecord, SystemLogRecord
from app.schemas.admin import AdminSystemConfig, AIWeights

logger = logging.getLogger("system_service")


def _record_to_schema(rec: SystemConfigRecord) -> AdminSystemConfig:
    weights_data = rec.weights if isinstance(rec.weights, dict) else {}
    return AdminSystemConfig(
        min_eye_contact_pct=rec.min_eye_contact_pct,
        ideal_wpm_min=rec.ideal_wpm_min,
        ideal_wpm_max=rec.ideal_wpm_max,
        max_filler_words_allowed=rec.max_filler_words_allowed,
        max_uploads_per_window=rec.max_uploads_per_window,
        rate_limit_window_minutes=rec.rate_limit_window_minutes,
        max_file_size_mb=rec.max_file_size_mb,
        weights=AIWeights(**weights_data) if weights_data else AIWeights(),
    )


async def get_or_create_system_config(db: AsyncSession) -> AdminSystemConfig:
    result = await db.execute(select(SystemConfigRecord).where(SystemConfigRecord.id == 1))
    rec = result.scalar_one_or_none()
    if not rec:
        rec = SystemConfigRecord(
            id=1,
            max_file_size_mb=settings.MAX_FILE_SIZE_MB,
        )
        db.add(rec)
        await db.commit()
        await db.refresh(rec)
    return _record_to_schema(rec)


async def save_system_config(db: AsyncSession, new_config: AdminSystemConfig) -> AdminSystemConfig:
    result = await db.execute(select(SystemConfigRecord).where(SystemConfigRecord.id == 1))
    rec = result.scalar_one_or_none()
    if not rec:
        rec = SystemConfigRecord(id=1)
        db.add(rec)

    rec.min_eye_contact_pct = new_config.min_eye_contact_pct
    rec.ideal_wpm_min = new_config.ideal_wpm_min
    rec.ideal_wpm_max = new_config.ideal_wpm_max
    rec.max_filler_words_allowed = new_config.max_filler_words_allowed
    rec.max_uploads_per_window = new_config.max_uploads_per_window
    rec.rate_limit_window_minutes = new_config.rate_limit_window_minutes
    rec.max_file_size_mb = new_config.max_file_size_mb
    rec.weights = new_config.weights.model_dump()
    rec.updated_at = datetime.utcnow()

    await db.commit()
    await db.refresh(rec)
    return _record_to_schema(rec)


async def write_system_log(
    db: AsyncSession,
    level: str,
    service: str,
    message: str,
    status_code: Optional[int] = None,
    endpoint: Optional[str] = None,
    ip: Optional[str] = None,
    user_id: Optional[str] = None,
    duration: Optional[str] = None,
    details: Optional[str] = None,
    stack_trace: Optional[str] = None,
) -> None:
    try:
        log_entry = SystemLogRecord(
            level=level.upper(),
            service=service,
            message=message[:512],
            status_code=status_code,
            request_id=f"req_{uuid.uuid4().hex[:8]}",
            endpoint=endpoint,
            ip=ip,
            user_id=user_id,
            duration=duration,
            details=details,
            stack_trace=stack_trace,
        )
        db.add(log_entry)
        await db.commit()
    except Exception as exc:
        logger.warning(f"Không thể ghi system log: {exc}")
        await db.rollback()


async def write_system_log_background(
    level: str,
    service: str,
    message: str,
    status_code: Optional[int] = None,
    endpoint: Optional[str] = None,
    user_id: Optional[str] = None,
    duration: Optional[str] = None,
    details: Optional[str] = None,
    stack_trace: Optional[str] = None,
) -> None:
    async with async_session_maker() as session:
        await write_system_log(
            db=session,
            level=level,
            service=service,
            message=message,
            status_code=status_code,
            endpoint=endpoint,
            user_id=user_id,
            duration=duration,
            details=details,
            stack_trace=stack_trace,
        )


async def prune_old_system_logs(retention_days: int = 30, max_rows: int = 5000) -> int:
    """
    Tự động dọn các nhật ký hệ thống quá hạn (> retention_days) hoặc vượt quá max_rows
    để tránh bảng system_logs phình to theo thời gian.
    """
    deleted_total = 0
    async with async_session_maker() as session:
        try:
            cutoff = datetime.utcnow() - timedelta(days=retention_days)
            res_age = await session.execute(
                delete(SystemLogRecord).where(SystemLogRecord.timestamp < cutoff)
            )
            deleted_total += res_age.rowcount or 0

            # Nếu vẫn còn hơn max_rows, xóa các bản ghi cũ nhất vượt ngưỡng
            keep_ids_subq = (
                select(SystemLogRecord.id)
                .order_by(desc(SystemLogRecord.timestamp), desc(SystemLogRecord.id))
                .limit(max_rows)
            )
            res_excess = await session.execute(
                delete(SystemLogRecord).where(SystemLogRecord.id.notin_(keep_ids_subq))
            )
            deleted_total += res_excess.rowcount or 0
            await session.commit()
            if deleted_total > 0:
                logger.info(f"[SystemLogs] Đã dọn {deleted_total} bản ghi nhật ký cũ.")
        except Exception as exc:
            logger.warning(f"Không thể dọn dẹp system_logs: {exc}")
            await session.rollback()
    return deleted_total

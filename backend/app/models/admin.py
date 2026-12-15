from datetime import datetime
from sqlalchemy import String, Integer, Text, DateTime, JSON
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class SystemConfigRecord(Base):
    __tablename__ = "system_configs"

    id: Mapped[int] = mapped_column(primary_key=True, default=1)
    min_eye_contact_pct: Mapped[int] = mapped_column(Integer, default=70)
    ideal_wpm_min: Mapped[int] = mapped_column(Integer, default=130)
    ideal_wpm_max: Mapped[int] = mapped_column(Integer, default=160)
    max_filler_words_allowed: Mapped[int] = mapped_column(Integer, default=4)
    max_uploads_per_window: Mapped[int] = mapped_column(Integer, default=5)
    rate_limit_window_minutes: Mapped[int] = mapped_column(Integer, default=10)
    max_file_size_mb: Mapped[int] = mapped_column(Integer, default=100)
    weights: Mapped[dict] = mapped_column(
        JSON,
        default=lambda: {
            "eye_contact": 0.25,
            "speech_rate": 0.25,
            "body_language": 0.20,
            "pitch": 0.15,
            "content": 0.15,
        },
    )
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class SystemLogRecord(Base):
    __tablename__ = "system_logs"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)
    level: Mapped[str] = mapped_column(String(20), default="INFO", index=True)
    service: Mapped[str] = mapped_column(String(100), default="FastAPI Server", index=True)
    message: Mapped[str] = mapped_column(String(512), nullable=False)
    status_code: Mapped[int] = mapped_column(Integer, nullable=True)
    request_id: Mapped[str] = mapped_column(String(64), nullable=True)
    endpoint: Mapped[str] = mapped_column(String(255), nullable=True)
    ip: Mapped[str] = mapped_column(String(64), nullable=True)
    user_id: Mapped[str] = mapped_column(String(64), nullable=True)
    duration: Mapped[str] = mapped_column(String(32), nullable=True)
    details: Mapped[str] = mapped_column(Text, nullable=True)
    stack_trace: Mapped[str] = mapped_column(Text, nullable=True)

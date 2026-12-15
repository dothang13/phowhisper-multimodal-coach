import os
from datetime import datetime, timedelta, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_, cast, String, desc
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import get_db
from app.models.user import User
from app.models.presentation import Presentation, PresentationStatus, PresentationScenario, AnalysisResult
from app.models.admin import SystemLogRecord
from app.api.v1.endpoints.auth import get_current_user
from app.services.system_service import (
    get_or_create_system_config,
    save_system_config,
    write_system_log,
)
from app.schemas.admin import (
    AdminKPIsResponse,
    ActivityDataPoint,
    TopicDistribution,
    RecentPracticeActivity,
    AdminUserItem,
    AdminUsersListResponse,
    AdminUserStatusUpdate,
    AdminSystemConfig,
    AdminLogItem,
    AdminLogsResponse,
    AdminSystemStatusResponse,
)

router = APIRouter(prefix="/admin", tags=["Admin Management"])


async def require_admin_role(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn không có quyền quản trị viên (Admin) để truy cập chức năng này."
        )
    return current_user


def parse_numeric_user_id(user_id_str: str) -> Optional[int]:
    cleaned = user_id_str.strip()
    if cleaned.startswith("usr_"):
        cleaned = cleaned[4:]
    if cleaned.isdigit():
        return int(cleaned)
    return None


# ─────────────────────────────────────────────────────────────────
# 1. GET /api/v1/admin/kpis
# ─────────────────────────────────────────────────────────────────
@router.get("/kpis", response_model=AdminKPIsResponse)
async def get_admin_kpis(
    admin: User = Depends(require_admin_role),
    db: AsyncSession = Depends(get_db)
):
    """
    Tổng hợp các chỉ số KPIs vận hành toàn hệ thống từ dữ liệu thực tế trong Database.
    """
    # 1. Thống kê sinh viên
    total_students_res = await db.execute(select(func.count(User.id)).where(User.role == "student"))
    total_students = total_students_res.scalar() or 0

    active_students_res = await db.execute(
        select(func.count(User.id)).where(User.role == "student", User.is_active == True)
    )
    active_students = active_students_res.scalar() or 0

    # 2. Thống kê phiên thuyết trình
    total_sessions_res = await db.execute(select(func.count(Presentation.id)))
    total_sessions = total_sessions_res.scalar() or 0

    completed_sessions_res = await db.execute(
        select(func.count(Presentation.id)).where(Presentation.status == PresentationStatus.COMPLETED)
    )
    completed_sessions = completed_sessions_res.scalar() or 0

    completion_rate = round((completed_sessions / total_sessions * 100), 1) if total_sessions > 0 else 0.0

    # 3. Điểm trung bình hệ thống
    avg_score_res = await db.execute(select(func.avg(AnalysisResult.total_score)))
    avg_score_val = avg_score_res.scalar()
    avg_score = round(float(avg_score_val), 1) if avg_score_val is not None else 0.0

    # 4. Biểu đồ hoạt động 7 ngày & 14 ngày (dữ liệu thực tế từ DB)
    now = datetime.utcnow()
    chart_7d: List[ActivityDataPoint] = []
    chart_14d: List[ActivityDataPoint] = []

    for days_back in range(13, -1, -1):
        target_date = now - timedelta(days=days_back)
        date_str = target_date.strftime("%d/%m")
        start_of_day = target_date.replace(hour=0, minute=0, second=0, microsecond=0)
        end_of_day = target_date.replace(hour=23, minute=59, second=59, microsecond=999999)

        count_res = await db.execute(
            select(func.count(Presentation.id)).where(
                Presentation.created_at >= start_of_day,
                Presentation.created_at <= end_of_day
            )
        )
        day_sessions = count_res.scalar() or 0

        point = ActivityDataPoint(label=date_str, sessions=day_sessions)
        chart_14d.append(point)
        if days_back < 7:
            chart_7d.append(point)

    # 5. Phân bố theo ngữ cảnh (Topic / Scenario Distribution)
    scenario_counts_res = await db.execute(
        select(Presentation.scenario, func.count(Presentation.id))
        .group_by(Presentation.scenario)
    )
    scenario_rows = scenario_counts_res.all()
    scenario_map = {row[0]: row[1] for row in scenario_rows}

    scenario_labels = {
        PresentationScenario.ACADEMIC: "Bảo vệ đồ án",
        PresentationScenario.PITCHING: "Gọi vốn (Pitching)",
        PresentationScenario.INTERVIEW: "Hùng biện",
    }

    topic_distribution: List[TopicDistribution] = []
    total_counted = sum(scenario_map.values())

    for sc_enum, label in scenario_labels.items():
        count = scenario_map.get(sc_enum, 0)
        pct = round((count / total_counted) * 100) if total_counted > 0 else 0
        topic_distribution.append(TopicDistribution(context=label, count=count, percentage=pct))

    # 6. Danh sách hoạt động luyện tập gần nhất
    recent_res = await db.execute(
        select(Presentation)
        .options(selectinload(Presentation.user), selectinload(Presentation.analysis_result))
        .order_by(desc(Presentation.created_at))
        .limit(6)
    )
    recent_presentations = recent_res.scalars().all()

    recent_activities: List[RecentPracticeActivity] = []
    for pres in recent_presentations:
        user_name = pres.user.full_name or pres.user.email.split("@")[0] if pres.user else "Sinh viên"
        res = pres.analysis_result
        score = res.total_score if res else 0.0
        dur_sec = 0.0
        if res and isinstance(res.audio_metrics, dict) and res.audio_metrics.get("duration_sec"):
            dur_sec = float(res.audio_metrics["duration_sec"])
        elif res and isinstance(res.transcript, dict) and res.transcript.get("duration_sec"):
            dur_sec = float(res.transcript["duration_sec"])
        dur_total = max(0, int(round(dur_sec)))
        duration_str = f"{dur_total // 60:02d}:{dur_total % 60:02d}" if dur_total > 0 else "00:00"
        context_name = scenario_labels.get(pres.scenario, "Học thuật")
        recent_activities.append(
            RecentPracticeActivity(
                id=pres.id,
                title=pres.title,
                context=context_name,
                userName=user_name,
                duration=duration_str,
                score=round(score, 1),
                date=pres.created_at.strftime("%d Th%m, %Y") if pres.created_at else "Hôm nay"
            )
        )

    return AdminKPIsResponse(
        totalStudents=total_students,
        activeStudents=active_students,
        totalSessions=total_sessions,
        avgScore=avg_score,
        completionRate=completion_rate,
        total_users=total_students,
        active_users_today=active_students,
        total_sessions=total_sessions,
        avg_system_score=avg_score,
        completion_rate=completion_rate,
        activity_chart_7d=chart_7d,
        activity_chart_14d=chart_14d,
        topic_distribution=topic_distribution,
        recent_activities=recent_activities
    )


# ─────────────────────────────────────────────────────────────────
# 2. GET /api/v1/admin/users
# ─────────────────────────────────────────────────────────────────
@router.get("/users", response_model=AdminUsersListResponse)
async def get_admin_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    search: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None),
    admin: User = Depends(require_admin_role),
    db: AsyncSession = Depends(get_db)
):
    """
    Tra cứu danh sách tài khoản sinh viên với hỗ trợ phân trang, tìm kiếm và lọc trạng thái.
    """
    query = select(User).options(selectinload(User.presentations))
    query = query.where(User.role == "student")

    if search:
        search_term = f"%{search.strip().lower()}%"
        query = query.where(
            or_(
                func.lower(User.full_name).ilike(search_term),
                func.lower(User.email).ilike(search_term),
                cast(User.id, String).ilike(search_term)
            )
        )

    if status_filter:
        if status_filter.lower() == "active":
            query = query.where(User.is_active == True)
        elif status_filter.lower() == "banned":
            query = query.where(User.is_active == False)

    count_query = select(func.count()).select_from(query.subquery())
    total_res = await db.execute(count_query)
    total_count = total_res.scalar() or 0

    query = query.order_by(User.id.asc()).offset(skip).limit(limit)
    res = await db.execute(query)
    users = res.scalars().all()

    items: List[AdminUserItem] = []
    for u in users:
        items.append(
            AdminUserItem(
                id=f"usr_{u.id}",
                name=u.full_name or u.email.split("@")[0],
                email=u.email,
                role=u.role,
                sessions_count=len(u.presentations) if u.presentations else 0,
                status="active" if u.is_active else "banned",
                created_at=u.created_at or datetime.utcnow()
            )
        )

    return AdminUsersListResponse(total=total_count, items=items)


# ─────────────────────────────────────────────────────────────────
# 3. PATCH /api/v1/admin/users/{user_id}/status
# ─────────────────────────────────────────────────────────────────
@router.patch("/users/{user_id}/status", response_model=AdminUserItem)
async def update_user_status(
    user_id: str,
    status_data: AdminUserStatusUpdate,
    admin: User = Depends(require_admin_role),
    db: AsyncSession = Depends(get_db)
):
    """
    Cập nhật trạng thái tài khoản sinh viên (Khóa hoặc Mở khóa truy cập).
    """
    numeric_id = parse_numeric_user_id(user_id)
    query = select(User).options(selectinload(User.presentations))

    if numeric_id is not None:
        query = query.where(or_(User.id == numeric_id, User.email == user_id))
    else:
        query = query.where(User.email == user_id)

    res = await db.execute(query)
    target_user = res.scalar_one_or_none()

    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Không tìm thấy người dùng với định danh '{user_id}'"
        )

    if target_user.id == admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quản trị viên không thể tự khóa tài khoản của chính mình."
        )

    new_active = status_data.status.lower() == "active"
    target_user.is_active = new_active
    await db.commit()
    await db.refresh(target_user)

    action_label = "Mở khóa" if new_active else "Khóa"
    await write_system_log(
        db=db,
        level="WARNING" if not new_active else "INFO",
        service="Admin Management",
        message=f"Quản trị viên đã {action_label} tài khoản {target_user.email}",
        status_code=200,
        endpoint=f"PATCH /api/v1/admin/users/{user_id}/status",
        user_id=f"usr_{admin.id}",
        details=f"Target user: usr_{target_user.id} ({target_user.email}) -> status={'active' if new_active else 'banned'}",
    )

    return AdminUserItem(
        id=f"usr_{target_user.id}",
        name=target_user.full_name or target_user.email.split("@")[0],
        email=target_user.email,
        role=target_user.role,
        sessions_count=len(target_user.presentations) if target_user.presentations else 0,
        status="active" if target_user.is_active else "banned",
        created_at=target_user.created_at or datetime.utcnow()
    )


# ─────────────────────────────────────────────────────────────────
# 4. GET /api/v1/admin/config & PUT /api/v1/admin/config
# ─────────────────────────────────────────────────────────────────
@router.get("/config", response_model=AdminSystemConfig)
async def get_system_config(
    admin: User = Depends(require_admin_role),
    db: AsyncSession = Depends(get_db)
):
    """
    Lấy thông số cấu hình ngưỡng đánh giá AI và giới hạn tốc độ từ Database.
    """
    return await get_or_create_system_config(db)


@router.put("/config", response_model=AdminSystemConfig)
async def update_system_config(
    new_config: AdminSystemConfig,
    admin: User = Depends(require_admin_role),
    db: AsyncSession = Depends(get_db)
):
    """
    Cập nhật và lưu trữ bền vững các tham số cấu hình hệ thống vào Database.
    """
    saved = await save_system_config(db, new_config)
    await write_system_log(
        db=db,
        level="INFO",
        service="Admin Management",
        message="Cập nhật cấu hình hệ thống thành công",
        status_code=200,
        endpoint="PUT /api/v1/admin/config",
        user_id=f"usr_{admin.id}",
        details=(
            f"max_file_size_mb={saved.max_file_size_mb}, "
            f"max_uploads_per_window={saved.max_uploads_per_window}/{saved.rate_limit_window_minutes}m, "
            f"min_eye_contact_pct={saved.min_eye_contact_pct}%"
        ),
    )
    return saved


# ─────────────────────────────────────────────────────────────────
# 5. GET /api/v1/admin/logs
# ─────────────────────────────────────────────────────────────────
@router.get("/logs", response_model=AdminLogsResponse)
async def get_admin_logs(
    level: Optional[str] = Query(None),
    service: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    admin: User = Depends(require_admin_role),
    db: AsyncSession = Depends(get_db)
):
    """
    Truy xuất nhật ký hoạt động thực tế của hệ thống từ Database.
    """
    query = select(SystemLogRecord)

    if level and level.upper() != "ALL":
        query = query.where(func.upper(SystemLogRecord.level) == level.upper())
    if service and service.upper() != "ALL":
        query = query.where(func.lower(SystemLogRecord.service) == service.lower())

    query = query.order_by(desc(SystemLogRecord.timestamp), desc(SystemLogRecord.id)).limit(limit)
    res = await db.execute(query)
    records = res.scalars().all()

    items: List[AdminLogItem] = []
    for rec in records:
        ts_val = rec.timestamp or datetime.now(timezone.utc)
        if ts_val.tzinfo is None:
            ts_val = ts_val.replace(tzinfo=timezone.utc)
        items.append(
            AdminLogItem(
                id=f"log_{rec.id}",
                timestamp=ts_val.isoformat(),
                level=rec.level,
                service=rec.service,
                message=rec.message,
                statusCode=rec.status_code,
                requestId=rec.request_id,
                endpoint=rec.endpoint,
                ip=rec.ip,
                userId=rec.user_id,
                duration=rec.duration,
                details=rec.details,
                stackTrace=rec.stack_trace,
            )
        )

    return AdminLogsResponse(total=len(items), items=items)


# ─────────────────────────────────────────────────────────────────
# 6. GET /api/v1/admin/system-status
# ─────────────────────────────────────────────────────────────────
@router.get("/system-status", response_model=AdminSystemStatusResponse)
async def get_admin_system_status(
    admin: User = Depends(require_admin_role),
    db: AsyncSession = Depends(get_db)
):
    """
    Trả về trạng thái hàng đợi AI Worker và dung lượng lưu trữ thực tế từ Database & ổ đĩa.
    """
    status_counts_res = await db.execute(
        select(Presentation.status, func.count(Presentation.id)).group_by(Presentation.status)
    )
    counts_map = {row[0]: int(row[1]) for row in status_counts_res.all()}

    pending_jobs = counts_map.get(PresentationStatus.PENDING, 0)
    processing_jobs = counts_map.get(PresentationStatus.PROCESSING, 0)
    failed_jobs = counts_map.get(PresentationStatus.FAILED, 0)
    completed_jobs = counts_map.get(PresentationStatus.COMPLETED, 0)

    max_capacity = 50
    active_queue = pending_jobs + processing_jobs
    utilization = min(100, int(round((active_queue / max_capacity) * 100)))

    total_bytes = 0
    if os.path.exists(settings.UPLOAD_DIR):
        for root, _, files in os.walk(settings.UPLOAD_DIR):
            for fname in files:
                try:
                    total_bytes += os.path.getsize(os.path.join(root, fname))
                except OSError:
                    pass

    return AdminSystemStatusResponse(
        pending_jobs=pending_jobs,
        processing_jobs=processing_jobs,
        failed_jobs=failed_jobs,
        completed_jobs=completed_jobs,
        max_queue_capacity=max_capacity,
        queue_utilization_pct=utilization,
        disk_used_mb=round(total_bytes / (1024 * 1024), 2),
        status="healthy",
    )

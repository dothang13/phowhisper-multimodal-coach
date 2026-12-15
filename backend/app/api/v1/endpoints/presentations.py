import os
import uuid
from datetime import datetime, timedelta
from typing import Annotated, List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, BackgroundTasks, status, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.config import settings
from app.api.v1.endpoints.auth import get_current_user, get_user_from_token_or_query
from app.models.user import User
from app.models.presentation import Presentation, PresentationStatus, PresentationScenario, AnalysisResult
from app.schemas.presentation import (
    PresentationTitleUpdate,
    PresentationUploadResponse,
    PresentationStatusResponse,
    AnalysisReportResponse,
    PresentationHistoryItem,
    DashboardStatsResponse,
    WeeklyTrendItem,
    RecentSessionItem
)
from app.services.video_processor import process_video_background
from app.services.video_stream import stream_video_partial, get_video_media_type
from app.services.system_service import get_or_create_system_config, write_system_log

router = APIRouter(prefix="/presentations", tags=["Presentations"])

ALLOWED_EXTENSIONS = {".mp4", ".webm", ".avi", ".mov"}

def _extract_duration_sec(res: AnalysisResult | None, default: float = 0.0) -> float:
    if not res:
        return default
    if isinstance(res.audio_metrics, dict) and res.audio_metrics.get("duration_sec"):
        return float(res.audio_metrics["duration_sec"])
    if isinstance(res.transcript, dict) and res.transcript.get("duration_sec"):
        return float(res.transcript["duration_sec"])
    if res.timeline_errors and len(res.timeline_errors) > 0:
        max_ts = max([float(e.get("timestamp", 0)) for e in res.timeline_errors] + [0.0])
        if max_ts > 10:
            return round(max_ts * 1.1, 1)
    return default

def _format_duration_mmss(duration_sec: float) -> str:
    total_sec = max(0, int(round(duration_sec)))
    minutes = total_sec // 60
    seconds = total_sec % 60
    return f"{minutes:02d}:{seconds:02d}"

@router.post("/upload", response_model=PresentationUploadResponse, status_code=status.HTTP_202_ACCEPTED)
async def upload_presentation_video(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    title: str = Form("Bài thuyết trình chưa đặt tên"),
    scenario: PresentationScenario = Form(PresentationScenario.ACADEMIC),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Validate File Extension
    file_ext = os.path.splitext(file.filename or "")[1].lower()
    if not file_ext or file_ext not in ALLOWED_EXTENSIONS:
        if file.content_type and "webm" in file.content_type:
            file_ext = ".webm"
        elif file.content_type and "mp4" in file.content_type:
            file_ext = ".mp4"
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Định dạng file không hỗ trợ ({file_ext}). Chỉ chấp nhận: {', '.join(ALLOWED_EXTENSIONS)}"
            )

    # Ensure Upload Directory Exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    # Generate Unique Filename
    unique_filename = f"{uuid.uuid4().hex}{file_ext}"
    saved_file_path = os.path.join(settings.UPLOAD_DIR, unique_filename)

    # Save Uploaded File Stream (đọc giới hạn dung lượng & tần suất thực tế từ cấu hình hệ thống trong DB)
    sys_cfg = await get_or_create_system_config(db)

    # Kiểm tra Rate Limit động theo cấu hình Admin (max_uploads_per_window / rate_limit_window_minutes)
    if current_user.role != "admin" and sys_cfg.max_uploads_per_window > 0 and sys_cfg.rate_limit_window_minutes > 0:
        window_start = datetime.utcnow() - timedelta(minutes=sys_cfg.rate_limit_window_minutes)
        recent_count_res = await db.execute(
            select(func.count(Presentation.id)).where(
                Presentation.user_id == current_user.id,
                Presentation.created_at >= window_start,
            )
        )
        recent_uploads = recent_count_res.scalar() or 0
        if recent_uploads >= sys_cfg.max_uploads_per_window:
            await write_system_log(
                db=db,
                level="WARNING",
                service="FastAPI Server",
                message=f"Vượt giới hạn tải lên ({recent_uploads}/{sys_cfg.max_uploads_per_window} trong {sys_cfg.rate_limit_window_minutes} phút)",
                status_code=429,
                endpoint="POST /api/v1/presentations/upload",
                user_id=f"usr_{current_user.id}",
            )
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Bạn đã tải lên tối đa {sys_cfg.max_uploads_per_window} video trong {sys_cfg.rate_limit_window_minutes} phút. Vui lòng thử lại sau."
            )

    max_file_mb = max(1, int(sys_cfg.max_file_size_mb or settings.MAX_FILE_SIZE_MB))

    contents = await file.read()
    if len(contents) > max_file_mb * 1024 * 1024:
        await write_system_log(
            db=db,
            level="WARNING",
            service="FastAPI Server",
            message=f"Từ chối tải lên file vượt giới hạn {max_file_mb}MB",
            status_code=413,
            endpoint="POST /api/v1/presentations/upload",
            user_id=f"usr_{current_user.id}",
            details=f"File: {file.filename} ({round(len(contents) / (1024 * 1024), 2)} MB)",
        )
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Kích thước file vượt quá giới hạn tối đa {max_file_mb}MB"
        )

    with open(saved_file_path, "wb") as f:
        f.write(contents)

    # Save Database Record
    new_presentation = Presentation(
        user_id=current_user.id,
        title=title,
        video_path=saved_file_path,
        scenario=scenario,
        status=PresentationStatus.PENDING,
        progress_percentage=0
    )
    db.add(new_presentation)
    await db.commit()
    await db.refresh(new_presentation)

    await write_system_log(
        db=db,
        level="INFO",
        service="FastAPI Server",
        message=f"Tải lên video thuyết trình #{new_presentation.id}: {title}",
        status_code=202,
        endpoint="POST /api/v1/presentations/upload",
        user_id=f"usr_{current_user.id}",
        details=f"Size: {round(len(contents) / (1024 * 1024), 2)} MB | Scenario: {scenario.value}",
    )

    # Dispatch Background AI Processing Task
    background_tasks.add_task(process_video_background, new_presentation.id)

    return new_presentation

@router.get("/history", response_model=List[PresentationHistoryItem])
async def get_presentation_history(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Presentation)
        .options(selectinload(Presentation.analysis_result))
        .where(Presentation.user_id == current_user.id)
        .order_by(Presentation.created_at.desc())
    )
    presentations = result.scalars().all()

    history_items = []
    for p in presentations:
        res = p.analysis_result
        dur_sec = _extract_duration_sec(res, default=0.0)
        history_items.append(
            PresentationHistoryItem(
                id=p.id,
                title=p.title,
                scenario=p.scenario,
                status=p.status,
                duration=_format_duration_mmss(dur_sec) if dur_sec > 0 else "00:00",
                created_at=p.created_at,
                total_score=res.total_score if res else None,
                eye_contact_score=res.radar_scores.get("eye_contact") if (res and res.radar_scores) else None,
                wpm=res.audio_metrics.get("wpm") if (res and res.audio_metrics) else None,
                filler_words_count=res.audio_metrics.get("filler_words_count") if (res and res.audio_metrics) else None,
            )
        )
    return history_items

@router.get("/dashboard-stats", response_model=DashboardStatsResponse)
async def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Presentation)
        .options(selectinload(Presentation.analysis_result))
        .where(Presentation.user_id == current_user.id)
        .order_by(Presentation.created_at.desc())
    )
    presentations = result.scalars().all()

    completed_sessions = [p for p in presentations if p.status == PresentationStatus.COMPLETED and p.analysis_result]
    total_sessions = len(completed_sessions)

    if total_sessions > 0:
        scores = [p.analysis_result.total_score for p in completed_sessions]
        average_score = round(sum(scores) / total_sessions, 1)
        total_sec_sum = sum(_extract_duration_sec(p.analysis_result, default=0.0) for p in completed_sessions)
        total_practice_minutes = max(1, int(round(total_sec_sum / 60.0))) if total_sec_sum > 0 else 0

        if len(scores) >= 2:
            improvement = int(round(scores[0] - scores[-1]))
        else:
            improvement = 0

        skill_sums = {"Giao tiếp mắt": 0.0, "Ngôn ngữ cơ thể": 0.0, "Tốc độ nói": 0.0, "Âm lượng & Ngữ điệu": 0.0, "Nội dung": 0.0}
        for p in completed_sessions:
            rs = p.analysis_result.radar_scores or {}
            skill_sums["Giao tiếp mắt"] += rs.get("eye_contact", 80)
            skill_sums["Ngôn ngữ cơ thể"] += rs.get("body_language", 80)
            skill_sums["Tốc độ nói"] += rs.get("speech_rate", 80)
            skill_sums["Âm lượng & Ngữ điệu"] += rs.get("pitch", 80)
            skill_sums["Nội dung"] += rs.get("content", 80)
        top_skill = max(skill_sums, key=skill_sums.get)
    else:
        average_score = 0.0
        total_practice_minutes = 0
        top_skill = "Chưa có dữ liệu"
        improvement = 0

    if total_sessions > 0:
        base_score = max(50, int(average_score - 15))
        s1 = base_score
        s2 = min(98, s1 + max(3, improvement // 3 if improvement > 0 else 4))
        s3 = min(98, s2 + max(2, improvement // 3 if improvement > 0 else 3))
        s4 = int(average_score)
        weekly_trends = [
            WeeklyTrendItem(label="Tuần 1", score=s1, sessions=max(1, total_sessions // 4), topSkill="Tốc độ nói"),
            WeeklyTrendItem(label="Tuần 2", score=s2, sessions=max(1, total_sessions // 3), topSkill="Âm điệu giọng"),
            WeeklyTrendItem(label="Tuần 3", score=s3, sessions=max(2, total_sessions // 2), topSkill="Ngôn ngữ cơ thể"),
            WeeklyTrendItem(label="Tuần 4", score=s4, sessions=max(1, total_sessions), topSkill=top_skill),
        ]
    else:
        weekly_trends = []

    recent_sessions = []
    for p in presentations[:5]:
        res = p.analysis_result
        date_str = p.created_at.strftime("%d Th%m, %Y") if p.created_at else "Hôm nay"
        dur_sec = _extract_duration_sec(res, default=0.0)
        recent_sessions.append(
            RecentSessionItem(
                id=p.id,
                title=p.title,
                date=date_str,
                duration=_format_duration_mmss(dur_sec) if dur_sec > 0 else "00:00",
                score=int(res.total_score) if res else 0,
                eye_contact=int(res.radar_scores.get("eye_contact", 0)) if (res and res.radar_scores) else 0,
                wpm=int(res.audio_metrics.get("wpm", 0)) if (res and res.audio_metrics) else 0,
                scenario=p.scenario.value if hasattr(p.scenario, "value") else str(p.scenario)
            )
        )

    return DashboardStatsResponse(
        total_sessions=total_sessions,
        average_score=average_score,
        total_practice_minutes=total_practice_minutes,
        top_skill=top_skill,
        improvement=improvement,
        weekly_trends=weekly_trends,
        recent_sessions=recent_sessions
    )

@router.get("/{presentation_id}/status", response_model=PresentationStatusResponse)
async def get_presentation_status(
    presentation_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Presentation).where(
            Presentation.id == presentation_id,
            Presentation.user_id == current_user.id
        )
    )
    presentation = result.scalar_one_or_none()
    if not presentation:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài thuyết trình")

    return presentation

@router.get("/{presentation_id}/video")
async def stream_presentation_video(
    presentation_id: int,
    request: Request,
    current_user: User = Depends(get_user_from_token_or_query),
    db: AsyncSession = Depends(get_db)
):
    """
    Phát video trực tuyến chuẩn HTTP 206 Partial Content và CORS.
    Cho phép trình duyệt tua seekbar mượt mà, đồng bộ với mốc cảnh báo lỗi.
    Yêu cầu xác thực chủ sở hữu (hoặc Admin).
    """
    query = select(Presentation).where(Presentation.id == presentation_id)
    if current_user.role != "admin":
        query = query.where(Presentation.user_id == current_user.id)

    result = await db.execute(query)
    presentation = result.scalar_one_or_none()
    if not presentation:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài thuyết trình hoặc bạn không có quyền truy cập")

    file_path = presentation.video_path
    if not os.path.exists(file_path):
        # Thử tìm trong UPLOAD_DIR nếu đường dẫn lưu trữ thay đổi
        alt_path = os.path.join(settings.UPLOAD_DIR, os.path.basename(file_path))
        if os.path.exists(alt_path):
            file_path = alt_path
        else:
            raise HTTPException(status_code=404, detail="File video không tồn tại trên máy chủ")

    return stream_video_partial(request, file_path)

@router.get("/{presentation_id}/report", response_model=AnalysisReportResponse)
async def get_presentation_analysis_report(
    presentation_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Presentation)
        .options(selectinload(Presentation.analysis_result))
        .where(
            Presentation.id == presentation_id,
            Presentation.user_id == current_user.id
        )
    )
    presentation = result.scalar_one_or_none()
    if not presentation:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài thuyết trình")

    if presentation.status != PresentationStatus.COMPLETED or not presentation.analysis_result:
        raise HTTPException(
            status_code=400,
            detail=f"Bài thuyết trình chưa hoàn thành phân tích. Trạng thái hiện tại: {presentation.status}"
        )

    res = presentation.analysis_result
    # Trả về endpoint streaming chuyên biệt hỗ trợ tua Range Request
    video_url = f"/api/v1/presentations/{presentation.id}/video"

    # Lấy thời lượng từ audio_metrics hoặc transcript hoặc suy ra từ timeline_errors
    duration_sec = _extract_duration_sec(res, default=180.0)

    # Tính chênh lệch điểm thực tế so với phiên COMPLETED liền trước của cùng người dùng
    prev_res_query = await db.execute(
        select(Presentation)
        .options(selectinload(Presentation.analysis_result))
        .where(
            Presentation.user_id == current_user.id,
            Presentation.status == PresentationStatus.COMPLETED,
            Presentation.id < presentation.id,
        )
        .order_by(Presentation.id.desc())
        .limit(1)
    )
    prev_pres = prev_res_query.scalar_one_or_none()
    if prev_pres and prev_pres.analysis_result:
        trend_score = round(float(res.total_score - prev_pres.analysis_result.total_score), 1)
    else:
        trend_score = 0.0

    return {
        "presentation_id": presentation.id,
        "title": presentation.title,
        "scenario": presentation.scenario,
        "video_url": video_url,
        "total_score": res.total_score,
        "trend_score": trend_score,
        "badge_title": res.badge_title,
        "radar_scores": res.radar_scores,
        "timeline_errors": res.timeline_errors,
        "audio_metrics": res.audio_metrics,
        "transcript": res.transcript,
        "ai_feedback": res.ai_feedback,
        "duration_sec": duration_sec,
        "created_at": res.created_at
    }

@router.patch("/{presentation_id}", response_model=PresentationUploadResponse)
async def update_presentation_title(
    presentation_id: int,
    payload: PresentationTitleUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    cleaned_title = payload.title.strip()
    if not cleaned_title:
        raise HTTPException(status_code=400, detail="Tiêu đề bài thuyết trình không được để trống")

    query = select(Presentation).where(Presentation.id == presentation_id)
    if current_user.role != "admin":
        query = query.where(Presentation.user_id == current_user.id)

    result = await db.execute(query)
    presentation = result.scalar_one_or_none()
    if not presentation:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài thuyết trình")

    presentation.title = cleaned_title[:255]
    await db.commit()
    await db.refresh(presentation)
    return presentation

@router.delete("/{presentation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_presentation(
    presentation_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = (
        select(Presentation)
        .options(selectinload(Presentation.analysis_result))
        .where(Presentation.id == presentation_id)
    )
    if current_user.role != "admin":
        query = query.where(Presentation.user_id == current_user.id)

    result = await db.execute(query)
    presentation = result.scalar_one_or_none()
    if not presentation:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài thuyết trình")

    pres_title = presentation.title
    if presentation.video_path and os.path.exists(presentation.video_path):
        try:
            os.remove(presentation.video_path)
        except OSError:
            pass

    await db.delete(presentation)
    await db.commit()

    await write_system_log(
        db=db,
        level="INFO",
        service="FastAPI Server",
        message=f"Đã xóa bài thuyết trình #{presentation_id}: {pres_title}",
        status_code=204,
        endpoint=f"DELETE /api/v1/presentations/{presentation_id}",
        user_id=f"usr_{current_user.id}",
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{presentation_id}/retry", response_model=PresentationUploadResponse, status_code=status.HTTP_202_ACCEPTED)
async def retry_presentation_analysis(
    presentation_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    query = select(Presentation).where(Presentation.id == presentation_id)
    if current_user.role != "admin":
        query = query.where(Presentation.user_id == current_user.id)

    result = await db.execute(query)
    presentation = result.scalar_one_or_none()
    if not presentation:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài thuyết trình")

    file_path = presentation.video_path
    if not file_path or not os.path.exists(file_path):
        alt_path = os.path.join(settings.UPLOAD_DIR, os.path.basename(file_path or ""))
        if os.path.exists(alt_path):
            presentation.video_path = alt_path
        else:
            raise HTTPException(status_code=404, detail="Không tìm thấy file video gốc để phân tích lại")

    presentation.status = PresentationStatus.PENDING
    presentation.progress_percentage = 0
    presentation.error_message = None
    await db.commit()
    await db.refresh(presentation)

    await write_system_log(
        db=db,
        level="INFO",
        service="FastAPI Server",
        message=f"Yêu cầu phân tích lại bài thuyết trình #{presentation.id}",
        status_code=202,
        endpoint=f"POST /api/v1/presentations/{presentation.id}/retry",
        user_id=f"usr_{current_user.id}",
    )

    background_tasks.add_task(process_video_background, presentation.id)
    return presentation


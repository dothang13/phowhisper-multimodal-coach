import os
import sys
import logging
from typing import Optional, Dict, Any, Callable
import numpy as np

from app.core.config import settings
from app.models.presentation import PresentationScenario

logger = logging.getLogger("ai_engine_service")

# Đảm bảo scripts_dir nằm trong sys.path để import được modules AI
if settings.SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, settings.SCRIPTS_DIR)

# Thiết lập biến môi trường WEIGHTS_DIR cho các module con
os.environ["WEIGHTS_DIR"] = settings.WEIGHTS_DIR

_ai_engine_instance = None

def get_ai_engine():
    """
    Singleton AI Assessment Engine.
    Khởi tạo nạp trọng số 1 lần duy nhất (Warm-up) khi ứng dụng chạy.
    """
    global _ai_engine_instance
    if _ai_engine_instance is None:
        try:
            from ai_assessment_engine import MultimodalAIAssessmentEngine
            logger.info(
                f"Đang khởi tạo MultimodalAIAssessmentEngine từ: {settings.SCRIPTS_DIR} "
                f"(Weights: {settings.WEIGHTS_DIR} | ENABLE_ASR={settings.ENABLE_ASR})"
            )
            _ai_engine_instance = MultimodalAIAssessmentEngine(
                enable_asr=settings.ENABLE_ASR,
                weights_dir=settings.WEIGHTS_DIR,
            )
            logger.info("MultimodalAIAssessmentEngine đã sẵn sàng!")
        except Exception as e:
            logger.exception(f"Lỗi khởi tạo MultimodalAIAssessmentEngine: {e}")
            raise RuntimeError(f"Không thể khởi tạo bộ não AI: {e}") from e
    return _ai_engine_instance

def map_scenario_to_context(scenario: PresentationScenario) -> str:
    """Ánh xạ PresentationScenario của Backend sang context_type của AI Engine."""
    mapping = {
        PresentationScenario.ACADEMIC: "do_an",
        PresentationScenario.PITCHING: "pitching",
        PresentationScenario.INTERVIEW: "hung_bien",
    }
    return mapping.get(scenario, "do_an")

def calculate_badge_title(score: float, scenario: PresentationScenario) -> str:
    """Xác định danh hiệu diễn giả dựa trên tổng điểm và bối cảnh."""
    if score >= 90:
        return "Diễn giả Xuất sắc"
    elif score >= 80:
        return "Diễn giả Tự tin"
    elif score >= 70:
        return "Diễn giả Triển vọng"
    elif score >= 55:
        return "Người rèn luyện Chăm chỉ"
    return "Người mới Bắt đầu"

def format_ai_result_for_db(ai_result: Dict[str, Any], scenario: PresentationScenario) -> Dict[str, Any]:
    """
    Chuyển đổi dictionary đầu ra của AI Engine sang cấu trúc tương thích 100%
    với Model AnalysisResult (PostgreSQL) và API Response Schema của Frontend.
    """
    overall_score = round(float(ai_result.get("overall_score", 75.0)), 1)
    rubric = ai_result.get("rubric_scores", {})
    metrics = ai_result.get("metrics", {})
    transcript_info = ai_result.get("transcript_info", {})
    telemetry = ai_result.get("telemetry_timeseries", [])
    events = ai_result.get("events", [])
    feedback_v1 = ai_result.get("feedback", {})
    xai = ai_result.get("xai_report", {})
    shap = ai_result.get("shap_explanation", {})
    duration_sec = float(ai_result.get("duration_sec", 60.0))

    # 1. Biểu đồ Radar 5 trục chuẩn hóa (giữ tương thích 5 khóa cũ + bổ sung khóa chi tiết)
    facial_expr = round(float(rubric.get("facial_expression_score", 75.0)), 1)
    voice_energy = round(float(rubric.get("voice_energy_score", facial_expr)), 1)
    filler_ctrl = round(float(rubric.get("filler_control_score", 85.0)), 1)
    radar_scores = {
        "eye_contact": round(float(rubric.get("eye_contact_score", 75.0)), 1),
        "body_language": round(float(rubric.get("head_posture_score", 75.0)), 1),
        "speech_rate": round(float(rubric.get("speech_rate_score", 75.0)), 1),
        "pitch": voice_energy,
        "content": filler_ctrl,
        "facial_expression": facial_expr,
        "voice_energy": voice_energy,
        "filler_control": filler_ctrl,
    }

    # 2. Timeline các mốc lỗi (ưu tiên events chuẩn schema v1.1, fallback telemetry_timeseries)
    def _classify_error_type(msg: str, raw_type: str = "") -> str:
        combined = f"{raw_type} {msg}".lower()
        if "mắt" in combined or "ánh mắt" in combined or "looking_away" in combined:
            return "EYE_CONTACT_LOST"
        if "tư thế" in combined or "đầu" in combined or "head_pose" in combined:
            return "POSTURE_VIOLATION"
        if "đệm" in combined or "filler" in combined:
            return "FILLER_WORD"
        if "tốc độ" in combined or "wpm" in combined or "speech_rate" in combined:
            return "SPEECH_RATE_HIGH"
        return "GENERAL_WARNING"

    timeline_errors = []
    if isinstance(events, list) and len(events) > 0:
        for ev in events:
            msg = ev.get("description") or ev.get("violation_type") or "Lệch chuẩn thuyết trình"
            start_ms = float(ev.get("start_ms", 0.0))
            timeline_errors.append({
                "timestamp": round(start_ms / 1000.0, 1),
                "type": _classify_error_type(msg, str(ev.get("type", ""))),
                "message": msg
            })
    else:
        for item in telemetry:
            if item.get("is_violation"):
                msg = item.get("violation_type", "Lệch chuẩn thuyết trình")
                timeline_errors.append({
                    "timestamp": round(float(item.get("timestamp_sec", 0.0)), 1),
                    "type": _classify_error_type(msg),
                    "message": msg
                })

    # Giới hạn tối đa 25 mốc lỗi phân bố đều để không làm rối Seekbar
    if len(timeline_errors) > 25:
        step = max(1, len(timeline_errors) // 25)
        timeline_errors = timeline_errors[::step][:25]

    # 3. Audio Metrics (ưu tiên giá trị đo trực tiếp từ metrics & transcript_info)
    wpm_metric = metrics.get("whitespace_units_per_minute", {}).get("value") if isinstance(metrics, dict) else None
    if wpm_metric is not None and float(wpm_metric) > 0:
        avg_wpm = int(round(float(wpm_metric)))
    else:
        wpm_list = [t.get("wpm_instant", 0) for t in telemetry if t.get("wpm_instant", 0) > 0]
        avg_wpm = int(round(float(np.mean(wpm_list)))) if wpm_list else 138

    f0_list = [t.get("pitch_f0_hz", 0) for t in telemetry if t.get("pitch_f0_hz", 0) > 40]
    f0_iqr = metrics.get("f0_iqr_hz", {}).get("value") if isinstance(metrics, dict) else None
    if len(f0_list) > 5:
        f0_std = float(np.std(f0_list))
    elif f0_iqr is not None:
        f0_std = float(f0_iqr) / 1.35
    else:
        f0_std = 16.0

    if f0_std > 22.0:
        pitch_variation = "Rất linh hoạt, có nhấn nhá cảm xúc tốt"
    elif f0_std >= 12.0:
        pitch_variation = "Độ biến thiên ổn định, ngữ điệu tự nhiên"
    else:
        pitch_variation = "Giọng hơi đều, cần nhấn nhá thêm trọng âm"

    if isinstance(transcript_info, dict) and transcript_info.get("nonlexical_filler_count") is not None:
        nonlex = int(transcript_info.get("nonlexical_filler_count") or 0)
        disc = int(transcript_info.get("discourse_filler_count") or 0)
        filler_count = max(0, nonlex + disc)
    else:
        filler_count = max(0, int(round((100.0 - float(rubric.get("filler_control_score", 90.0))) * 0.12)))
    pause_count = max(1, int(round(duration_sec * 0.05)))

    audio_metrics = {
        "wpm": avg_wpm,
        "pause_count": pause_count,
        "filler_words_count": filler_count,
        "pitch_variation": pitch_variation,
        "duration_sec": round(duration_sec, 1)
    }

    # 4. Transcript (ưu tiên bản bóc băng nguyên văn từ PhoWhisper ASR nếu có)
    words_count = (
        int(transcript_info["whitespace_unit_count"])
        if isinstance(transcript_info, dict) and transcript_info.get("whitespace_unit_count") is not None
        else int(round(avg_wpm * (max(duration_sec, 1.0) / 60.0)))
    )
    verbatim_text = (
        str(transcript_info.get("transcript_verbatim", "")).strip()
        if isinstance(transcript_info, dict)
        else ""
    )
    fallback_summary_text = (
        f"Bài thuyết trình dài {int(duration_sec)} giây với tốc độ phát âm trung bình {avg_wpm} từ/phút (WPM). "
        f"Hệ thống ghi nhận tỷ lệ tương tác ánh mắt đạt {radar_scores['eye_contact']}%, "
        f"kiểm soát tư thế đạt {radar_scores['body_language']}%, và tỷ lệ kiểm soát từ đệm đạt {radar_scores['filler_control']}%."
    )
    transcript = {
        "full_text": verbatim_text if verbatim_text else fallback_summary_text,
        "source": transcript_info.get("source", "acoustic_syllable_envelope") if isinstance(transcript_info, dict) else "summary",
        "segments": transcript_info.get("segments", []) if isinstance(transcript_info, dict) else [],
        "words_count": words_count,
        "duration_sec": round(duration_sec, 1),
        "shap_summary": shap.get("top_penalties", [])[:3]
    }

    # 5. AI Feedback & Action Plan (ưu tiên feedback schema v1.1, fallback xai_report)
    strengths = feedback_v1.get("strengths") or xai.get("strengths") or ["Phong thái tự tin", "Âm lượng rõ ràng"]

    weaknesses = []
    for imp in feedback_v1.get("improvements", []):
        if isinstance(imp, dict) and imp.get("text"):
            weaknesses.append(str(imp["text"]))
        elif isinstance(imp, str):
            weaknesses.append(imp)
    if not weaknesses:
        weaknesses = xai.get("weaknesses") or ["Cần điều tiết nhịp thở và giữ ánh mắt ổn định hơn"]

    action_items = []
    if isinstance(feedback_v1.get("exercises"), list) and len(feedback_v1["exercises"]) > 0:
        action_items = [str(ex) for ex in feedback_v1["exercises"]]
    else:
        for item in xai.get("action_plan", []):
            if isinstance(item, dict):
                day = item.get("day", "")
                ex = item.get("exercise", "")
                action_items.append(f"{day}: {ex}" if day else ex)
            else:
                action_items.append(str(item))

    if not action_items:
        action_items = [
            "Luyện tập ngẩng cao đầu duy trì ánh mắt vào camera tối thiểu 70% thời lượng.",
            "Đặt các mốc ngắt nghỉ 1-2 giây sau mỗi luận điểm chính để giảm từ đệm."
        ]

    ai_feedback = {
        "strengths": strengths,
        "weaknesses": weaknesses,
        "action_items": action_items
    }

    badge = calculate_badge_title(overall_score, scenario)

    return {
        "total_score": overall_score,
        "badge_title": badge,
        "radar_scores": radar_scores,
        "timeline_errors": timeline_errors,
        "audio_metrics": audio_metrics,
        "transcript": transcript,
        "ai_feedback": ai_feedback
    }


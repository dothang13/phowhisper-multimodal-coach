import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import Sidebar, { UserRole } from "./Sidebar";
import { Button, Card, Badge } from "./components/common";
import { getReportBySessionId, DetailedSessionReport } from "./mocks/mockHistory";
import { presentationService } from "./services";
import { useAuth } from "./context/AuthContext";

/* ── Dynamic Radar Chart ─────────────────────────────────────── */
function RadarChart({
  metrics,
}: {
  metrics: DetailedSessionReport["radarMetrics"];
}) {
  const cx = 110,
    cy = 110,
    r = 76;

  const axes = [
    { label: "Tốc độ (WPM)", angle: -90, value: metrics.wpmPercent },
    { label: "Giao tiếp mắt", angle: -18, value: metrics.eyeContactPercent },
    { label: "Cảm xúc", angle: 54, value: metrics.emotionPercent },
    { label: "Ngôn ngữ cơ thể", angle: 126, value: metrics.bodyLanguagePercent },
    { label: "Âm lượng giọng", angle: 198, value: metrics.volumePercent },
  ];

  const toXY = (angle: number, radius: number) => ({
    x: cx + radius * Math.cos((angle * Math.PI) / 180),
    y: cy + radius * Math.sin((angle * Math.PI) / 180),
  });

  const rings = [0.25, 0.5, 0.75, 1];
  const dataPoints = axes.map((a) => toXY(a.angle, r * a.value));
  const dataPath =
    dataPoints
      .map(
        (p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`
      )
      .join(" ") + " Z";

  return (
    <svg viewBox="0 0 220 220" className="w-full max-w-[210px]">
      <defs>
        <linearGradient id="radarFill" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#276749" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#276749" stopOpacity="0.06" />
        </linearGradient>
      </defs>

      {/* Grid rings */}
      {rings.map((s) => {
        const pts = axes.map((a) => toXY(a.angle, r * s));
        const d =
          pts
            .map(
              (p, i) =>
                `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`
            )
            .join(" ") + " Z";
        return (
          <path
            key={s}
            d={d}
            fill="none"
            stroke="#DCE5DF"
            strokeWidth="1"
          />
        );
      })}

      {/* Axis spokes */}
      {axes.map((a) => {
        const end = toXY(a.angle, r);
        return (
          <line
            key={a.label}
            x1={cx}
            y1={cy}
            x2={end.x.toFixed(1)}
            y2={end.y.toFixed(1)}
            stroke="#DCE5DF"
            strokeWidth="1"
          />
        );
      })}

      {/* Data polygon */}
      <path
        d={dataPath}
        fill="url(#radarFill)"
        stroke="#276749"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* Data dots */}
      {dataPoints.map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r="3.5"
          fill="#276749"
          stroke="white"
          strokeWidth="1.5"
        />
      ))}

      {/* Labels */}
      {axes.map((a) => {
        const pos = toXY(a.angle, r + 15);
        return (
          <text
            key={a.label}
            x={pos.x}
            y={pos.y}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="9"
            fontWeight="500"
            fill="#69766F"
            fontFamily="Inter, sans-serif"
          >
            {a.label}
          </text>
        );
      })}
    </svg>
  );
}

/* ── Score ring (Deep Forest Green) ─────────────────────────── */
function ScoreRing({ score }: { score: number }) {
  const R = 44,
    sw = 6.5;
  const circ = 2 * Math.PI * (R - sw / 2);
  const dash = (score / 100) * circ;
  return (
    <svg
      width={R * 2}
      height={R * 2}
      viewBox={`0 0 ${R * 2} ${R * 2}`}
      className="-rotate-90"
    >
      <circle
        cx={R}
        cy={R}
        r={R - sw / 2}
        fill="none"
        stroke="#DCE5DF"
        strokeWidth={sw}
      />
      <circle
        cx={R}
        cy={R}
        r={R - sw / 2}
        fill="none"
        stroke="#276749"
        strokeWidth={sw}
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
      />
    </svg>
  );
}

/* ── Unified Metric Bar ─────────────────────────────────── */
function MetricBar({
  label,
  value,
  max = 100,
  unit = "%",
}: {
  label: string;
  value: number;
  max?: number;
  unit?: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-[12.5px]">
        <span className="font-medium text-[#68766f]">{label}</span>
        <span className="font-semibold text-[#172b25] tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <div className="h-1.5 bg-[#DCE5DF] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full bg-[#276749] transition-all"
          style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
        />
      </div>
    </div>
  );
}

/* ── Main Report Page ─────────────────────────────────────── */
interface ReportPageProps {
  onNav: (view: string) => void;
  userRole: UserRole;
}

export default function ReportPage({ onNav, userRole }: ReportPageProps) {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { currentUser } = useAuth();
  const [report, setReport] = useState<DetailedSessionReport | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoverMarker, setHoverMarker] = useState<number | null>(null);
  const [playhead, setPlayhead] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoDuration, setVideoDuration] = useState(180);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [videoError, setVideoError] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [useNativeControls, setUseNativeControls] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!sessionId) {
      setLoading(false);
      return;
    }

    let isSubscribed = true;
    setLoading(true);

    presentationService
      .getReport(sessionId)
      .then((data) => {
        if (!isSubscribed) return;
        setVideoError(false);
        const durSeconds = data.duration_sec && data.duration_sec > 0 ? Math.round(data.duration_sec) : 180;
        setVideoDuration(durSeconds);
        const durMinutes = Math.floor(durSeconds / 60);
        const durSecRemainder = Math.floor(durSeconds % 60);
        const formattedDuration = `${String(durMinutes).padStart(2, "0")}:${String(durSecRemainder).padStart(2, "0")}`;

        const scenarioMap: Record<string, string> = {
          ACADEMIC: "Bảo vệ đồ án",
          PITCHING: "Gọi vốn (Pitching)",
          INTERVIEW: "Hùng biện",
        };
        const emotionScore = data.radar_scores?.facial_expression ?? data.radar_scores?.pitch ?? 80;
        const volumeScore = data.radar_scores?.voice_energy ?? data.radar_scores?.pitch ?? 85;
        const fillerScore =
          data.radar_scores?.filler_control ??
          data.radar_scores?.content ??
          Math.max(0, 100 - (data.audio_metrics?.filler_words_count || 0) * 10);

        const mapped: DetailedSessionReport = {
          sessionId: data.presentation_id,
          title: data.title || "Bài thuyết trình",
          date: new Date(data.created_at).toLocaleDateString("vi-VN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          duration: formattedDuration,
          context: (data.scenario && scenarioMap[data.scenario]) || "Bảo vệ đồ án",
          overallScore: Math.round(data.total_score || 80),
          trendScore: Math.round(data.trend_score ?? 0),
          grade: (data.total_score || 80) >= 85 ? "Xuất sắc" : (data.total_score || 80) >= 70 ? "Tốt" : "Cần cải thiện",
          gradeDescription: data.badge_title || "Diễn giả Tiềm Năng",
          radarMetrics: {
            wpmPercent: Math.min(100, Math.round(data.radar_scores?.speech_rate || 85)) / 100,
            eyeContactPercent: Math.min(100, Math.round(data.radar_scores?.eye_contact || 88)) / 100,
            emotionPercent: Math.min(100, Math.round(emotionScore)) / 100,
            bodyLanguagePercent: Math.min(100, Math.round(data.radar_scores?.body_language || 82)) / 100,
            volumePercent: Math.min(100, Math.round(volumeScore)) / 100,
          },
          metricBars: {
            eyeContact: Math.round(data.radar_scores?.eye_contact || 88),
            wpmSpeed: Math.round(data.radar_scores?.speech_rate || 85),
            confidence: Math.round(data.radar_scores?.body_language || 82),
            fillerWordControl: Math.round(fillerScore),
          },
          rawMetrics: {
            eyeContact: Math.round(data.radar_scores?.eye_contact || 88),
            wpm: data.audio_metrics?.wpm || 142,
            fillerWords: data.audio_metrics?.filler_words_count || 0,
          },
          timelineMarkers: (data.timeline_errors || []).map((err) => ({
            pct: Math.min(95, Math.max(5, (err.timestamp / durSeconds) * 100)),
            timestamp: err.timestamp,
            color: err.type?.includes("LOST") ? "#C24141" : "#B7791F",
            symbol: err.type?.includes("LOST") ? "⚠️" : "⚡",
            label: err.message,
            severity: err.type?.includes("LOST") ? "Cần lưu ý" : "Nhẹ",
          })),
          transcript:
            typeof data.transcript?.full_text === "string"
              ? data.transcript.full_text
              : "Bản bóc băng lời nói đang được hoàn thiện...",
          transcriptSource:
            typeof data.transcript?.source === "string" ? data.transcript.source : undefined,
          transcriptSegments: Array.isArray(data.transcript?.segments)
            ? data.transcript.segments.filter(
                (seg) => seg && typeof seg.text === "string" && seg.text.trim().length > 0
              )
            : [],
          strengths: {
            title: "Điểm mạnh",
            description: data.ai_feedback?.strengths?.join(". ") || "Giữ vững giao tiếp mắt tốt và phong thái đĩnh đạc.",
          },
          improvements: {
            title: "Cần cải thiện",
            description: data.ai_feedback?.weaknesses?.join(". ") || "Cần điều tiết nhịp thở và giảm các khoảng dừng ngập ngừng.",
          },
          recommendation: {
            title: "Khuyến nghị từ AI Coach",
            description: data.ai_feedback?.action_items?.join(". ") || "Luyện tập ngẩng cao đầu duy trì ánh mắt ngay cả khi suy nghĩ.",
          },
        };

        setReport(mapped);
        if (data.video_url) {
          setVideoUrl(presentationService.resolveVideoUrl(data.video_url));
        }
        setLoading(false);
      })
      .catch((err) => {
        console.warn("[ReportPage] Lấy báo cáo từ API không thành công, sử dụng dữ liệu mẫu:", err);
        const fallback = getReportBySessionId(sessionId);
        setReport(fallback || null);
        // Luôn luôn kết nối luồng video thật từ backend để người dùng phát lại được video
        if (sessionId) {
          setVideoUrl(presentationService.resolveVideoUrl(`/presentations/${sessionId}/video`));
        }
        setLoading(false);
      });

    return () => {
      isSubscribed = false;
    };
  }, [sessionId]);

  const formatTime = (seconds: number): string => {
    if (!seconds || isNaN(seconds) || seconds < 0) return "00:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleSeek = (newPct: number) => {
    setPlayhead(newPct);
    if (videoRef.current && videoDuration > 0) {
      const targetTime = (newPct / 100) * videoDuration;
      videoRef.current.currentTime = targetTime;
      setCurrentTime(targetTime);
    }
  };

  const handleMarkerClick = (marker: { pct: number; timestamp?: number }) => {
    if (videoRef.current) {
      let targetTime = marker.timestamp;
      if (targetTime === undefined) {
        targetTime = (marker.pct / 100) * (videoDuration || 180);
      }
      videoRef.current.currentTime = targetTime;
      setCurrentTime(targetTime);
      setPlayhead(videoDuration > 0 ? (targetTime / videoDuration) * 100 : marker.pct);
      videoRef.current.play().catch(() => { });
      setIsPlaying(true);
    } else {
      setPlayhead(marker.pct);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      const dur = videoRef.current.duration;
      if (dur && !isNaN(dur) && isFinite(dur)) {
        setVideoDuration(dur);
      }
      // Nạp frame đầu tiên để không bị đen màn hình khi tải trang
      if (videoRef.current.currentTime === 0) {
        try {
          videoRef.current.currentTime = 0.001;
        } catch (_) { }
      }
    }
  };

  const handleLoadedData = () => {
    if (videoRef.current && videoRef.current.currentTime === 0) {
      try {
        videoRef.current.currentTime = 0.001;
      } catch (_) { }
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const cur = videoRef.current.currentTime;
      const dur = videoRef.current.duration || videoDuration || 180;
      setCurrentTime(cur);
      if (dur > 0) {
        setPlayhead((cur / dur) * 100);
      }
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      const nextMuted = !videoRef.current.muted;
      videoRef.current.muted = nextMuted;
      setIsMuted(nextMuted);
    }
  };

  const toggleFullscreen = () => {
    if (videoRef.current) {
      if (!document.fullscreenElement) {
        videoRef.current.requestFullscreen().catch(() => { });
      } else {
        document.exitFullscreen().catch(() => { });
      }
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      const playPromise = videoRef.current.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setIsPlaying(true);
            setVideoError(false);
          })
          .catch((err) => {
            console.warn("[ReportPage] Trình duyệt chặn autoplay có tiếng, thử chế độ tắt tiếng:", err);
            if (videoRef.current) {
              videoRef.current.muted = true;
              setIsMuted(true);
              videoRef.current
                .play()
                .then(() => setIsPlaying(true))
                .catch(() => setVideoError(true));
            }
          });
      }
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const changeRate = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen bg-[#F5F7F6] overflow-hidden font-[Inter,sans-serif] text-[#24312B]">
        <Sidebar userRole={userRole} activeItem="history" onNav={onNav} />
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-3 border-[#276749] border-t-transparent animate-spin" />
            <p className="text-[13.5px] font-medium text-[#69766F]">Đang tải báo cáo phân tích...</p>
          </div>
        </main>
      </div>
    );
  }

  /* Trạng thái khi không tìm thấy phiên hoặc ID không hợp lệ */
  if (!report) {
    return (
      <div className="flex h-screen bg-[#F5F7F6] overflow-hidden font-[Inter,sans-serif] text-[#24312B]">
        <Sidebar userRole={userRole} activeItem="history" onNav={onNav} />
        <main className="flex-1 flex items-center justify-center p-6">
          <Card className="max-w-md w-full p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#FEE2E2] text-[#C24141] flex items-center justify-center mx-auto text-xl font-bold">
              !
            </div>
            <div className="space-y-1">
              <h2 className="text-[16px] font-bold text-[#24312B]">
                Không tìm thấy phiên luyện tập
              </h2>
              <p className="text-[12px] text-[#69766F] leading-relaxed">
                Phiên luyện tập với mã nhận diện "{sessionId || "chưa xác định"}" không tồn tại hoặc đã bị gỡ bỏ khỏi hệ thống.
              </p>
            </div>
            <div className="pt-2">
              <Button
                variant="primary"
                size="md"
                onClick={() => onNav("history")}
                className="w-full justify-center"
              >
                Quay lại danh sách lịch sử
              </Button>
            </div>
          </Card>
        </main>
      </div>
    );
  }

  const handleSeekToTime = (sec: number) => {
    const safeSec = Math.max(0, sec);
    if (videoRef.current) {
      videoRef.current.currentTime = safeSec;
      setCurrentTime(safeSec);
      setPlayhead(videoDuration > 0 ? Math.min(100, (safeSec / videoDuration) * 100) : 0);
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    } else {
      setCurrentTime(safeSec);
      setPlayhead(videoDuration > 0 ? Math.min(100, (safeSec / videoDuration) * 100) : 0);
    }
  };

  const renderHighlightedTranscript = (text: string) => {
    const fillerRegex =
      /(?<![\p{L}\p{N}_])(ừm|ờ|à|ơ|ưm|thì là|kiểu như|nói chung là|tức là|nghĩa là)(?![\p{L}\p{N}_])/giu;
    const parts = text.split(fillerRegex);
    return parts.map((part, idx) =>
      idx % 2 === 1 ? (
        <mark
          key={idx}
          className="px-1 py-0.5 mx-0.5 rounded bg-[#FEF3C7] text-[#92400E] font-semibold"
          title="Từ đệm phát hiện"
        >
          {part}
        </mark>
      ) : (
        <span key={idx}>{part}</span>
      )
    );
  };

  const handleCopyTranscript = () => {
    if (!report?.transcript) return;
    navigator.clipboard?.writeText(report.transcript).then(() => {
      setCopiedTranscript(true);
      window.setTimeout(() => setCopiedTranscript(false), 2000);
    });
  };

  const activeCaptionSegment = report?.transcriptSegments?.find(
    (seg) => currentTime >= seg.start_sec && currentTime <= seg.end_sec + 0.5
  );
  const activeCaptionText =
    activeCaptionSegment?.text ||
    (report?.transcriptSegments && report.transcriptSegments.length > 0
      ? report.transcriptSegments[0].text
      : report?.transcript || "");

  const handleExportPdf = () => {
    if (!report) return;
    const esc = (str: string) =>
      String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const markersHtml =
      report.timelineMarkers.length > 0
        ? report.timelineMarkers
            .map(
              (m) =>
                `<li><strong>${formatTime(m.timestamp ?? (m.pct / 100) * videoDuration)}</strong> (${esc(
                  m.severity
                )}): ${esc(m.label)}</li>`
            )
            .join("")
        : "<li>Không ghi nhận mốc lỗi nổi bật.</li>";

    const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Báo cáo Đánh giá Thuyết trình - ${esc(report.title)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #24312B; margin: 28px; line-height: 1.55; }
    h1 { color: #276749; font-size: 22px; margin-bottom: 4px; }
    .meta { color: #69766F; font-size: 13px; margin-bottom: 20px; }
    .score-box { display: flex; gap: 18px; align-items: center; padding: 14px 18px; border: 1px solid #DCE5DF; border-radius: 10px; background: #F5F7F6; margin-bottom: 20px; }
    .score-num { font-size: 36px; font-weight: 700; color: #276749; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
    .card { border: 1px solid #DCE5DF; border-radius: 8px; padding: 12px; }
    .card .label { font-size: 11px; color: #69766F; text-transform: uppercase; }
    .card .val { font-size: 18px; font-weight: 700; margin-top: 4px; }
    h2 { font-size: 15px; color: #276749; border-bottom: 1px solid #DCE5DF; padding-bottom: 4px; margin-top: 20px; }
    ul { padding-left: 18px; }
    li { margin-bottom: 4px; font-size: 13px; }
    p { font-size: 13px; }
  </style>
</head>
<body>
  <h1>${esc(report.title)}</h1>
  <div class="meta">Ngữ cảnh: ${esc(report.context)} · Ngày: ${esc(report.date)} · Thời lượng: ${esc(report.duration)}</div>
  <div class="score-box">
    <div class="score-num">${report.overallScore}/100</div>
    <div>
      <div style="font-weight:700;font-size:15px;">${esc(report.grade)} — ${esc(report.gradeDescription)}</div>
      <div style="font-size:12px;color:#69766F;">Báo cáo phân tích kỹ năng thuyết trình đa phương thức (PBL6 AI Coach)</div>
    </div>
  </div>
  <div class="grid">
    <div class="card"><div class="label">Giao tiếp mắt</div><div class="val">${report.rawMetrics.eyeContact}%</div></div>
    <div class="card"><div class="label">Tốc độ nói</div><div class="val">${report.rawMetrics.wpm} WPM</div></div>
    <div class="card"><div class="label">Từ đệm phát hiện</div><div class="val">${report.rawMetrics.fillerWords} từ</div></div>
  </div>
  <h2>Nhận xét từ AI Coach</h2>
  <p><strong>${esc(report.strengths.title)}:</strong> ${esc(report.strengths.description)}</p>
  <p><strong>${esc(report.improvements.title)}:</strong> ${esc(report.improvements.description)}</p>
  <p><strong>${esc(report.recommendation.title)}:</strong> ${esc(report.recommendation.description)}</p>
  <h2>Các mốc thời gian cần lưu ý</h2>
  <ul>${markersHtml}</ul>
  <h2>Nội dung tóm tắt / Transcript</h2>
  <p>${esc(report.transcript)}</p>
</body>
</html>`;

    const printWin = window.open("", "_blank", "width=900,height=700");
    if (printWin) {
      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();
      printWin.focus();
      setTimeout(() => {
        printWin.print();
      }, 250);
    } else {
      window.print();
    }
  };

  return (
    <div
      className="flex h-screen overflow-hidden font-[Inter,sans-serif] text-[#172b25]"
      style={{
        background:
          "radial-gradient(ellipse at 80% 0%, #e7f7ee 0%, #f5faf7 38%, #f4faf6 75%)",
      }}
    >
      <Sidebar userRole={userRole} activeItem="history" onNav={onNav} />

      {/* ── MAIN CONTENT ──────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-16 flex-shrink-0 bg-white/85 backdrop-blur-sm border-b border-[#e5eee9] flex items-center justify-between px-6 z-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNav("history")}
              className="p-1.5 rounded-xl text-[#68766f] hover:text-[#176b4b] hover:bg-[#edf7f1] transition-colors"
              title="Quay lại lịch sử"
              aria-label="Quay lại lịch sử"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M15 19l-7-7 7-7"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-[17.5px] font-bold text-[#172b25] leading-tight">
                  {report.title}
                </h1>
                <Badge variant="primary">Báo cáo hoàn chỉnh</Badge>
              </div>
              <p className="text-[12.5px] text-[#75817b] mt-0.5">
                Ngày ghi: {report.date} · Thời lượng: {report.duration} · Ngữ cảnh: {report.context}
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportPdf}
            leftIcon={
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 3v12M7 10l5 5 5-5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            }
          >
            Xuất PDF
          </Button>
        </header>

        {/* Body Layout: 60 / 40 Split */}
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
          {/* ── LEFT: Video, Timeline & Transcript (60%) ───── */}
          <div className="flex-1 lg:flex-[6] min-w-0 flex flex-col overflow-y-auto p-5 space-y-4 border-r border-[#e5eee9]">
            {/* Video Player Box */}
            <div className="w-full aspect-video min-h-[300px] max-h-[520px] rounded-2xl overflow-hidden bg-black border border-[#DCE5DF] relative group select-none shadow-md flex items-center justify-center">
              {videoUrl ? (
                <>
                  <video
                    ref={videoRef}
                    src={videoUrl}
                    crossOrigin="anonymous"
                    controls={useNativeControls}
                    className="w-full h-full object-contain bg-black cursor-pointer"
                    onClick={togglePlay}
                    onTimeUpdate={handleTimeUpdate}
                    onLoadedMetadata={handleLoadedMetadata}
                    onLoadedData={handleLoadedData}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onEnded={() => setIsPlaying(false)}
                    onError={(e) => {
                      console.warn("[ReportPage] Trình duyệt báo lỗi giải mã video:", e);
                      setVideoError(true);
                    }}
                    playsInline
                    preload="auto"
                  />

                  {/* Lớp gradient đáy - chỉ ở 1/3 dưới để text và thanh điều khiển dễ đọc, không che mờ video */}
                  {!useNativeControls && (
                    <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none z-10" />
                  )}

                  {/* Nút bật/tắt phụ đề trực tiếp (CC) góc trên phải khung video */}
                  {!videoError && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowCaptions((v) => !v);
                      }}
                      title={showCaptions ? "Ẩn bản ghi lời nói trên video" : "Hiện bản ghi lời nói trên video"}
                      className={`absolute top-3 right-3 z-20 px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-wide border transition-all cursor-pointer backdrop-blur-sm ${
                        showCaptions
                          ? "bg-[#276749]/90 text-white border-white/30"
                          : "bg-black/55 text-white/75 border-white/20 hover:bg-black/75"
                      }`}
                    >
                      CC {showCaptions ? "BẬT" : "TẮT"}
                    </button>
                  )}

                  {/* Phụ đề / Bản ghi lời nói trực tiếp trên khung Video */}
                  {showCaptions && !videoError && activeCaptionText && (
                    <div
                      className={`absolute inset-x-4 z-20 flex justify-center pointer-events-none ${
                        useNativeControls ? "bottom-14" : "bottom-16"
                      }`}
                    >
                      <div className="max-w-[92%] px-3.5 py-2 rounded-xl bg-black/75 backdrop-blur-sm text-white text-[13px] leading-snug text-center shadow-lg border border-white/10 line-clamp-2">
                        {activeCaptionText}
                      </div>
                    </div>
                  )}

                  {/* Nút Play to ở tâm khi video dừng - Trong suốt không phủ rèm đen */}
                  {!isPlaying && !videoError && !useNativeControls && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                      <button
                        type="button"
                        onClick={togglePlay}
                        className="pointer-events-auto w-16 h-16 rounded-full bg-[#276749]/95 hover:bg-[#276749] text-white flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all cursor-pointer border-2 border-white/30 backdrop-blur-xs"
                        aria-label="Phát video"
                      >
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="white" className="ml-1">
                          <polygon points="5 3 19 12 5 21 5 3" />
                        </svg>
                      </button>
                    </div>
                  )}

                  {/* Cảnh báo và giải pháp khi trình duyệt không giải mã được video */}
                  {videoError && (
                    <div className="absolute inset-0 z-30 bg-black/90 flex flex-col items-center justify-center p-6 text-center text-white space-y-3">
                      <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                          <line x1="12" y1="9" x2="12" y2="13" />
                          <line x1="12" y1="17" x2="12.01" y2="17" />
                        </svg>
                      </div>
                      <div className="space-y-1">
                        <p className="font-semibold text-[14px]">Không thể giải mã trực tiếp khung hình video</p>
                        <p className="text-[12px] text-white/70 max-w-md">
                          Video đã được nộp và phân tích AI thành công. Vui lòng mở video trong tab mới hoặc bật trình phát gốc của trình duyệt.
                        </p>
                      </div>
                      <div className="flex items-center gap-3 pt-1">
                        <a
                          href={videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-4 py-2 rounded-lg bg-[#276749] text-white text-[12px] font-medium hover:bg-[#1f533a] transition-all"
                        >
                          Mở video trong tab mới ↗
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setVideoError(false);
                            setUseNativeControls(true);
                          }}
                          className="px-4 py-2 rounded-lg bg-white/20 text-white text-[12px] font-medium hover:bg-white/30 transition-all"
                        >
                          Dùng trình phát gốc
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-[#1A231F] text-white/70 relative">
                  <img
                    src="https://images.unsplash.com/photo-1758876020207-67890de8aa73?w=900&h=506&fit=crop&auto=format"
                    alt="Recorded presentation session"
                    className="w-full h-full object-cover opacity-60 absolute inset-0"
                  />
                  <div className="relative z-10 flex flex-col items-center gap-2">
                    <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
                        <polygon points="5 3 19 12 5 21 5 3" />
                      </svg>
                    </div>
                    <span className="text-xs text-white/80 font-medium">Video lưu trữ (Mô phỏng dữ liệu)</span>
                  </div>
                </div>
              )}

              {/* Top Session Info Pill và Controls toggle */}
              {!useNativeControls && (
                <>
                  <div className="absolute top-3 left-3 z-20 pointer-events-none">
                    <span className="bg-black/60 backdrop-blur-sm text-white text-[11px] font-medium px-2.5 py-1 rounded-md border border-white/10 flex items-center gap-1.5 shadow-sm">
                      <span className="w-2 h-2 rounded-full bg-[#276749] animate-pulse" />
                      Phiên #{report.sessionId} — {videoUrl ? "Video bài thuyết trình" : "Video lưu trữ"}
                    </span>
                  </div>

                  <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setUseNativeControls(true)}
                      className="bg-black/60 backdrop-blur-sm text-white/90 hover:text-white text-[11px] font-medium px-2 py-1 rounded-md border border-white/10 hover:bg-black/80 transition-all cursor-pointer shadow-sm"
                      title="Bật trình phát gốc của trình duyệt (HTML5 Controls)"
                    >
                      Điều khiển gốc
                    </button>
                    <div className="bg-black/60 backdrop-blur-sm text-white text-[11.5px] font-mono font-medium px-2.5 py-1 rounded-md border border-white/10 shadow-sm">
                      {formatTime(videoDuration)}
                    </div>
                  </div>
                </>
              )}

              {/* Bottom Playback Controls */}
              {!useNativeControls && (
                <div className="absolute bottom-0 left-0 right-0 px-4 py-3 flex flex-col gap-2 z-20">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={0.1}
                    value={playhead}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    className="w-full h-1.5 accent-[#276749] bg-white/30 rounded cursor-pointer transition-all"
                    aria-label="Tua video"
                  />
                  <div className="flex items-center justify-between text-[12px] text-white">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={togglePlay}
                        className="w-8 h-8 rounded-md bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
                        aria-label={isPlaying ? "Tạm dừng video" : "Phát video"}
                      >
                        {isPlaying ? (
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
                            <rect x="6" y="4" width="4" height="16" />
                            <rect x="14" y="4" width="4" height="16" />
                          </svg>
                        ) : (
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
                            <polygon points="5 3 19 12 5 21 5 3" />
                          </svg>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={toggleMute}
                        className="w-8 h-8 rounded-md bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer"
                        aria-label={isMuted ? "Bật âm thanh" : "Tắt âm thanh"}
                        title={isMuted ? "Bật âm thanh" : "Tắt âm thanh"}
                      >
                        {isMuted ? (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="white" />
                            <line x1="23" y1="9" x2="17" y2="15" />
                            <line x1="17" y1="9" x2="23" y2="15" />
                          </svg>
                        ) : (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="white" />
                            <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                          </svg>
                        )}
                      </button>

                      <span className="font-mono text-white/90 text-[12px]">
                        {formatTime(currentTime)} / {formatTime(videoDuration)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1.5 text-[11.5px] text-white/80">
                        {[0.5, 1, 1.5, 2].map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => changeRate(rate)}
                            className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${playbackRate === rate
                                ? "text-white font-semibold bg-[#276749]"
                                : "hover:text-white hover:bg-white/20"
                              }`}
                          >
                            {rate}×
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={toggleFullscreen}
                        className="w-8 h-8 rounded-md bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors cursor-pointer text-white"
                        aria-label="Toàn màn hình"
                        title="Toàn màn hình"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Thanh phụ trợ video: Mở tab mới, tải về máy, chuyển controls */}
            {videoUrl && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-[12.5px] bg-white rounded-[14px] border border-[#e5eee9]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-[#176b4b] flex-shrink-0" />
                  <span className="font-semibold text-[#172b25] flex-shrink-0">
                    Video bài thuyết trình
                  </span>
                  <span className="text-[#75817b] text-[12px] hidden sm:inline">
                    · Phiên #{report.sessionId}
                  </span>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setUseNativeControls(!useNativeControls)}
                    className="text-[#176b4b] font-medium hover:underline cursor-pointer"
                  >
                    {useNativeControls ? "Ẩn điều khiển gốc" : "Dùng điều khiển gốc"}
                  </button>
                  <span className="text-[#dce6e0]">|</span>
                  <a
                    href={videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#176b4b] font-medium hover:underline"
                  >
                    Mở tab mới
                  </a>
                  <span className="text-[#dce6e0]">|</span>
                  <a
                    href={videoUrl}
                    download
                    className="text-[#176b4b] font-medium hover:underline"
                  >
                    Tải về
                  </a>
                </div>
              </div>
            )}

            {/* Event Timeline & Warnings */}
            <div className="bg-white border border-[#e5eee9] rounded-[19px] p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-bold text-[#172b25] uppercase tracking-wider">
                  Dòng thời gian sự kiện
                </p>
                <div className="flex items-center gap-3.5 text-[12.5px] text-[#68766f]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#C24141]" />
                    <span>Cần lưu ý</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#B7791F]" />
                    <span>Từ đệm</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#3B82F6]" />
                    <span>Nhịp điệu</span>
                  </span>
                </div>
              </div>

              {/* Timeline Track with Markers */}
              <div className="relative h-7 flex items-center">
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-1.5 bg-[#DCE5DF] rounded-full" />
                <div
                  className="absolute left-0 top-1/2 -translate-y-1/2 h-1.5 bg-[#276749] rounded-full transition-all duration-100"
                  style={{ width: `${playhead}%` }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#276749] border-2 border-white shadow z-20 transition-all duration-100"
                  style={{ left: `calc(${playhead}% - 7px)` }}
                />

                {/* {report.timelineMarkers.map((m, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleMarkerClick(m)}
                    className="absolute top-1/2 -translate-y-1/2 z-10 cursor-pointer focus:outline-none group/marker"
                    style={{ left: `calc(${m.pct}% - 7px)` }}
                    onMouseEnter={() => setHoverMarker(i)}
                    onMouseLeave={() => setHoverMarker(null)}
                    aria-label={`Chuyển đến mốc: ${m.label}`}
                  >
                    <div
                      className="w-3.5 h-3.5 rounded-full border-2 border-white shadow transition-transform hover:scale-125"
                      style={{ background: m.color }}
                    />
                    {hoverMarker === i && (
                      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-[#24312B] text-white text-[11px] font-medium px-2.5 py-1 rounded-md whitespace-nowrap z-30 pointer-events-none shadow-lg">
                        {m.symbol} {m.severity}: {m.label} ({formatTime(m.timestamp ?? (m.pct / 100) * videoDuration)})
                      </div>
                    )}
                  </button>
                ))} */}
              </div>

              {/* Marker Legend Detailed List */}
              <div
                className="flex flex-col gap-1 pt-2.5 border-t border-[#e5eee9] max-h-[220px] overflow-y-auto overscroll-contain pr-1 custom-scroll"
                style={{
                  overscrollBehavior: "contain",
                }}
              >
                {report.timelineMarkers.length === 0 ? (
                  <p className="text-center py-3 text-[12.5px] text-[#75817b] italic">
                    Không ghi nhận sự kiện bất thường nào trong bài thuyết trình.
                  </p>
                ) : (
                  report.timelineMarkers.map((m, i) => (
                    <div
                      key={i}
                      onClick={() => handleMarkerClick(m)}
                      className="flex items-center justify-between gap-3 text-[13px] px-3 py-2 rounded-xl hover:bg-[#f4faf6] cursor-pointer transition-colors group/item"
                      title="Nhấn để tua video đến thời điểm này"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full flex-shrink-0 ${
                            m.severity === "Cần lưu ý"
                              ? "bg-[#C24141]"
                              : m.severity === "Từ đệm"
                                ? "bg-[#B7791F]"
                                : "bg-[#3B82F6]"
                          }`}
                        />
                        <span
                          className={`font-semibold flex-shrink-0 ${
                            m.severity === "Cần lưu ý"
                              ? "text-[#C24141]"
                              : m.severity === "Từ đệm"
                                ? "text-[#B7791F]"
                                : "text-[#3B82F6]"
                          }`}
                        >
                          {m.severity}:
                        </span>
                        <span className="text-[#172b25] truncate">{m.label}</span>
                      </div>
                      <span className="text-[11.5px] font-mono text-[#68766f] group-hover/item:text-[#176b4b] font-medium bg-[#edf7f1] px-2.5 py-0.5 rounded-lg flex-shrink-0 tabular-nums">
                        {formatTime(m.timestamp ?? (m.pct / 100) * videoDuration)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Speech Transcript */}
            <div className="bg-white border border-[#e5eee9] rounded-[19px] p-5 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <p className="text-[13px] font-bold text-[#172b25] uppercase tracking-wider">
                    Bản ghi lời nói (Transcript)
                  </p>
                  {report.transcriptSource && (
                    <Badge variant="neutral">
                      {report.transcriptSource === "phowhisper_lora_asr"
                        ? "PhoWhisper ASR"
                        : report.transcriptSource === "gemini_audio_asr"
                        ? "Gemini Audio ASR"
                        : "Tóm tắt âm học"}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={report.rawMetrics.fillerWords > 6 ? "warning" : "success"}>
                    Phát hiện {report.rawMetrics.fillerWords} từ đệm
                  </Badge>
                  <button
                    type="button"
                    onClick={handleCopyTranscript}
                    className="text-[12px] font-medium px-2.5 py-1 rounded-lg border border-[#dce6e0] text-[#68766f] hover:text-[#172b25] hover:bg-[#f4faf6] transition-colors cursor-pointer"
                  >
                    {copiedTranscript ? "Đã sao chép" : "Sao chép"}
                  </button>
                </div>
              </div>

              {report.transcriptSegments && report.transcriptSegments.length > 0 ? (
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {report.transcriptSegments.map((seg, idx) => {
                    const isActive =
                      currentTime >= seg.start_sec && currentTime <= seg.end_sec + 0.5;
                    return (
                      <button
                        key={`${seg.start_sec}-${idx}`}
                        type="button"
                        onClick={() => handleSeekToTime(seg.start_sec)}
                        className={`w-full text-left flex items-start gap-3 px-3 py-2 rounded-xl border transition-all cursor-pointer ${
                          isActive
                            ? "bg-[#edf7f1] border-[#176b4b]/35 text-[#172b25]"
                            : "bg-[#f6faf8] border-transparent hover:bg-[#edf7f1]/70 hover:border-[#dcefe4]"
                        }`}
                      >
                        <span className="font-mono text-[11.5px] font-semibold text-[#176b4b] bg-white border border-[#dce6e0] rounded-md px-1.5 py-0.5 flex-shrink-0 mt-0.5">
                          {formatTime(seg.start_sec)}
                        </span>
                        <span className="text-[13.5px] leading-relaxed text-[#172b25]">
                          {renderHighlightedTranscript(seg.text)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[13.5px] text-[#172b25] leading-relaxed">
                  {renderHighlightedTranscript(report.transcript)}
                </p>
              )}
            </div>
          </div>

          {/* ── RIGHT: Prioritized Evaluation & Analysis (40%) ─── */}
          <div className="flex-1 lg:flex-[4] min-w-0 flex flex-col gap-4 overflow-y-auto p-5">
            {/* 1. TỔNG QUAN & ĐIỂM SỐ CHÍNH */}
            <div className="bg-white border border-[#e5eee9] rounded-[19px] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-bold text-[#172b25] uppercase tracking-wider">
                  1. Tổng quan &amp; Điểm số chính
                </p>
                <Badge variant={report.overallScore >= 80 ? "success" : "neutral"}>
                  {report.overallScore >= 80 ? "Đạt yêu cầu" : "Cần rèn luyện"}
                </Badge>
              </div>

              <div className="flex items-center gap-5">
                <div className="relative flex-shrink-0">
                  <ScoreRing score={report.overallScore} />
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[24px] font-bold text-[#172b25] leading-none">
                      {report.overallScore}
                    </span>
                    <span className="text-[11px] font-semibold text-[#75817b] uppercase tracking-wide">
                      / 100
                    </span>
                  </div>
                </div>

                <div className="flex-1 space-y-2">
                  <MetricBar label="Giao tiếp mắt" value={report.metricBars.eyeContact} />
                  <MetricBar label="Tốc độ nói" value={report.metricBars.wpmSpeed} />
                  <MetricBar label="Độ tự tin" value={report.metricBars.confidence} />
                  <MetricBar label="Hạn chế từ đệm" value={report.metricBars.fillerWordControl} />
                </div>
              </div>

              {/* Grade Banner */}
              <div className="flex items-center gap-3 bg-[#f5faf7] border border-[#dcefe4] rounded-xl p-3 text-[13px]">
                <div className="w-9 h-9 rounded-lg bg-[#dff3e8] font-bold text-[#176b4b] text-[14px] flex items-center justify-center flex-shrink-0">
                  {report.grade}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-[#172b25]">{report.gradeDescription}</p>
                  <p className="text-[#75817b] text-[12px] truncate">
                    Xếp hạng theo thang đo AI Coach
                  </p>
                </div>
                {report.trendScore !== null && report.trendScore !== 0 && (
                  <div
                    className={`ml-auto font-semibold text-right whitespace-nowrap ${
                      report.trendScore > 0 ? "text-[#176b4b]" : "text-[#C24141]"
                    }`}
                  >
                    {report.trendScore > 0 ? "+" : ""}
                    {report.trendScore} điểm
                  </div>
                )}
              </div>

              {/* Target WPM Comparison */}
              {currentUser?.targetWpm && (
                <div className="flex items-center justify-between text-[12.5px] px-3 py-2 rounded-xl bg-[#f5faf7] border border-[#dcefe4]">
                  <span className="text-[#68766f]">
                    Tốc độ thực tế: <strong className="text-[#172b25]">{report.rawMetrics.wpm} WPM</strong> (Mục tiêu: {currentUser.targetWpm} WPM)
                  </span>
                  <span
                    className={`font-semibold ${
                      Math.abs(report.rawMetrics.wpm - currentUser.targetWpm) <= 15
                        ? "text-[#176b4b]"
                        : "text-[#B7791F]"
                    }`}
                  >
                    {Math.abs(report.rawMetrics.wpm - currentUser.targetWpm) <= 15
                      ? "Đạt mục tiêu"
                      : `${report.rawMetrics.wpm > currentUser.targetWpm ? "+" : ""}${
                          report.rawMetrics.wpm - currentUser.targetWpm
                        } WPM`}
                  </span>
                </div>
              )}
            </div>

            {/* 2. NHỮNG ĐIỂM LÀM TỐT */}
            <div className="bg-white border border-[#e5eee9] rounded-[19px] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold text-[#172b25] uppercase tracking-wider">
                  2. Những điểm làm tốt
                </span>
                <Badge variant="success">Điểm mạnh</Badge>
              </div>

              <p className="text-[14px] font-semibold text-[#172b25]">
                {report.strengths.title}
              </p>
              <p className="text-[13px] text-[#68766f] leading-relaxed">
                {report.strengths.description}
              </p>
            </div>

            {/* 3. NHỮNG ĐIỂM CẦN CẢI THIỆN */}
            <div className="bg-white border border-[#e5eee9] rounded-[19px] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold text-[#172b25] uppercase tracking-wider">
                  3. Những điểm cần cải thiện
                </span>
                <Badge variant="warning">Cần tối ưu</Badge>
              </div>

              <p className="text-[14px] font-semibold text-[#172b25]">
                {report.improvements.title}
              </p>
              <p className="text-[13px] text-[#68766f] leading-relaxed">
                {report.improvements.description}
              </p>
            </div>

            {/* 4. CÁC CHỈ SỐ CHI TIẾT & BIỂU ĐỒ (RADAR) */}
            <div className="bg-white border border-[#e5eee9] rounded-[19px] p-5 space-y-3">
              <p className="text-[13px] font-bold text-[#172b25] uppercase tracking-wider">
                4. Phân tích đa chiều (Biểu đồ Radar)
              </p>
              <div className="flex flex-col items-center gap-3">
                <RadarChart metrics={report.radarMetrics} />
                <div className="grid grid-cols-5 gap-1.5 w-full pt-2.5 border-t border-[#e5eee9] text-center">
                  {[
                    {
                      label: "WPM",
                      value: `${Math.round(report.radarMetrics.wpmPercent * 100)}%`,
                    },
                    {
                      label: "Mắt",
                      value: `${Math.round(report.radarMetrics.eyeContactPercent * 100)}%`,
                    },
                    {
                      label: "Cảm xúc",
                      value: `${Math.round(report.radarMetrics.emotionPercent * 100)}%`,
                    },
                    {
                      label: "Cơ thể",
                      value: `${Math.round(report.radarMetrics.bodyLanguagePercent * 100)}%`,
                    },
                    {
                      label: "Âm lượng",
                      value: `${Math.round(report.radarMetrics.volumePercent * 100)}%`,
                    },
                  ].map(({ label, value }) => (
                    <div key={label}>
                      <span className="text-[13px] font-bold text-[#172b25] block">
                        {value}
                      </span>
                      <span className="text-[11.5px] text-[#75817b] font-medium">
                        {label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 5. KHUYẾN NGHỊ LUYỆN TẬP TIẾP THEO */}
            <div className="bg-white border border-[#e5eee9] rounded-[19px] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-bold text-[#172b25] uppercase tracking-wider">
                  5. Khuyến nghị luyện tập tiếp theo
                </span>
              </div>

              <p className="text-[14px] font-semibold text-[#172b25]">
                {report.recommendation.title}
              </p>
              <p className="text-[13px] text-[#68766f] leading-relaxed">
                {report.recommendation.description}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

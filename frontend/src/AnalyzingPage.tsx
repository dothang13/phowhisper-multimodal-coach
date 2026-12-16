import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import Sidebar, { UserRole } from "./Sidebar";
import { Button, Card, Badge } from "./components/common";
import { createMockSession } from "./mocks/mockHistory";
import { presentationService } from "./services";

/* ── Circular Progress (Standardized Deep Forest Green) ───────── */
function CircularProgress({ pct }: { pct: number }) {
  const R = 68;
  const stroke = 7;
  const norm = R - stroke / 2;
  const circ = 2 * Math.PI * norm;
  const dash = (pct / 100) * circ;

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: R * 2 + stroke, height: R * 2 + stroke }}
    >
      <svg
        width={R * 2 + stroke}
        height={R * 2 + stroke}
        viewBox={`0 0 ${R * 2 + stroke} ${R * 2 + stroke}`}
        className="-rotate-90 block"
      >
        {/* Track */}
        <circle
          cx={R + stroke / 2}
          cy={R + stroke / 2}
          r={norm}
          fill="none"
          stroke="#DCE5DF"
          strokeWidth={stroke}
        />
        {/* Main Arc */}
        <circle
          cx={R + stroke / 2}
          cy={R + stroke / 2}
          r={norm}
          fill="none"
          stroke="#276749"
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.35s ease" }}
        />
      </svg>

      {/* Center Label */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[26px] font-bold text-[#24312B] leading-none tracking-tight">
          {pct}%
        </span>
        <span className="text-[9.5px] font-semibold text-[#69766F] uppercase tracking-wider mt-1.5">
          {pct >= 100 ? "Hoàn thành" : "Đang xử lý"}
        </span>
      </div>
    </div>
  );
}

const STEP_DEFINITIONS = [
  { label: "Đang tải video lên hệ thống", doneAt: 10 },
  { label: "Trích xuất luồng âm thanh 16kHz", doneAt: 25 },
  { label: "Quét 478 điểm mốc khuôn mặt & góc đầu (MediaPipe)", doneAt: 45 },
  { label: "Đo lường tương tác ánh mắt & nụ cười AU12", doneAt: 60 },
  { label: "Phân tích nhịp độ nói (WPM) & cao độ F0", doneAt: 75 },
  { label: "Phát hiện và thống kê từ đệm tiếng Việt", doneAt: 88 },
  { label: "Tổng hợp bảng điểm Rubric 123D & AI Coach", doneAt: 100 },
];

function StepIcon({ done, active }: { done: boolean; active: boolean }) {
  if (done) {
    return (
      <div className="w-5 h-5 rounded-full bg-[#276749] text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0">
        ✓
      </div>
    );
  }
  if (active) {
    return (
      <div className="w-5 h-5 rounded-full border-2 border-[#276749] bg-white flex items-center justify-center flex-shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-[#276749] animate-pulse" />
      </div>
    );
  }
  return (
    <div className="w-5 h-5 rounded-full border border-[#DCE5DF] bg-[#F5F7F6] flex-shrink-0" />
  );
}

const TIPS = [
  "Duy trì giao tiếp mắt ít nhất 70% thời lượng giúp người nghe cảm thấy được kết nối.",
  "Khoảng tốc độ nói lý tưởng trong thuyết trình là từ 130 đến 160 từ/phút (WPM).",
  "Tạm dừng 1-2 giây trước khi chuyển ý giúp giảm thiểu hoàn toàn các từ đệm như 'ừm', 'à'.",
  "Thả lỏng hai vai và cử chỉ tay mở giúp bài nói tự nhiên và thuyết phục hơn.",
];

interface AnalyzingPageProps {
  onNav: (view: string) => void;
  onDone?: (newSessionId: string | number) => void;
  userRole: UserRole;
}

export default function AnalyzingPage({ onNav, onDone, userRole }: AnalyzingPageProps) {
  const [searchParams] = useSearchParams();
  const presentationId = searchParams.get("id");

  const [progress, setProgress] = useState(presentationId ? 15 : 42);
  const [tipIdx, setTipIdx] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const createdSessionRef = useRef<string | number | null>(null);

  // Đường dẫn video streaming từ backend để phát trực tiếp trong khi AI đang phân tích
  const videoStreamUrl = presentationId
    ? presentationService.resolveVideoUrl(`/presentations/${presentationId}/video`)
    : "";

  // Xoay vòng các mẹo luyện tập
  useEffect(() => {
    const tInterval = window.setInterval(() => {
      setTipIdx((i) => (i + 1) % TIPS.length);
    }, 4500);
    return () => window.clearInterval(tInterval);
  }, []);

  // Polling tiến độ thực tế từ Backend nếu có presentationId
  useEffect(() => {
    if (!presentationId) {
      // Chế độ mô phỏng fallback khi không có ID
      const pInterval = window.setInterval(() => {
        setProgress((p) => {
          if (p >= 100) {
            window.clearInterval(pInterval);
            return 100;
          }
          return p + Math.floor(Math.random() * 6 + 2);
        });
      }, 350);
      return () => window.clearInterval(pInterval);
    }

    let isSubscribed = true;
    let consecutiveErrors = 0;
    const pollInterval = window.setInterval(async () => {
      try {
        const data = await presentationService.getStatus(presentationId);
        if (!isSubscribed) return;
        consecutiveErrors = 0;

        if (data.status === "PROCESSING") {
          setProgress(Math.max(data.progress_percentage, 15));
        } else if (data.status === "COMPLETED") {
          setProgress(100);
          window.clearInterval(pollInterval);
          if (onDone && !createdSessionRef.current) {
            createdSessionRef.current = presentationId;
            setTimeout(() => onDone(presentationId), 700);
          }
        } else if (data.status === "FAILED") {
          window.clearInterval(pollInterval);
          setErrorMessage(data.error_message || "Quá trình phân tích bài thuyết trình thất bại.");
        }
      } catch (err: any) {
        consecutiveErrors += 1;
        console.warn("[AnalyzingPage] Polling failed:", err);
        const status = err?.status;
        if (status === 401 || status === 403 || status === 404 || consecutiveErrors >= 3) {
          window.clearInterval(pollInterval);
          setErrorMessage(
            err?.message || "Không thể kết nối máy chủ để theo dõi tiến trình phân tích. Vui lòng thử lại."
          );
        }
      }
    }, 1500);

    return () => {
      isSubscribed = false;
      window.clearInterval(pollInterval);
    };
  }, [presentationId, onDone]);

  // Fallback khi hoàn thành cho chế độ mock không có ID
  useEffect(() => {
    if (!presentationId && progress >= 100 && onDone && !createdSessionRef.current) {
      const newSession = createMockSession({
        title: "Phiên phân tích vừa ghi",
        context: "Luyện tập tự do",
        duration: "04:32",
        score: 83,
        trend: 3,
        eyeContact: 84,
        wpm: 156,
        fillerWords: 5,
      });
      createdSessionRef.current = newSession.id;
      const id = window.setTimeout(() => {
        onDone(newSession.id);
      }, 900);
      return () => window.clearTimeout(id);
    }
  }, [progress, presentationId, onDone]);

  const isCompleted = progress >= 100;

  // Xác định thông điệp phân tích theo thời gian thực
  const getScanningStageText = () => {
    if (progress < 25) return "Đang tách luồng âm thanh PCM 16kHz Mono...";
    if (progress < 50) return "MediaPipe FaceLandmarker: Đang quét 478 điểm mốc 3D khuôn mặt...";
    if (progress < 70) return "Đo lường góc quay đầu (Yaw/Pitch/Roll) và tỉ lệ nhìn thẳng camera...";
    if (progress < 85) return "Phân tích âm học Prosody: Đo WPM, khoảng lặng chết và đếm từ đệm...";
    if (progress < 98) return "Mô hình CatBoost 123D: Dự đoán 5 đầu điểm Rubric & SHAP XAI...";
    return "Huấn luyện viên AI đang lập lộ trình cải thiện cá nhân hóa...";
  };

  return (
    <div
      className="flex h-screen overflow-hidden font-[Inter,sans-serif] text-[#172b25]"
      style={{
        background:
          "radial-gradient(ellipse at 80% 0%, #e7f7ee 0%, #f5faf7 38%, #f4faf6 75%)",
      }}
    >
      <Sidebar userRole={userRole} activeItem="analyzing" onNav={onNav} />

      {/* ── MAIN CONTENT ──────────────────────────────────── */}
      <main className="flex-1 flex flex-col p-5 sm:p-7 overflow-y-auto relative">
        {/* Soft decorative top-right pastel wave & sparkles */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 w-[480px] h-[160px] overflow-hidden opacity-70"
        >
          <svg viewBox="0 0 480 160" className="w-full h-full" preserveAspectRatio="none">
            <path d="M110,0 C190,65 320,30 480,100 L480,0 Z" fill="#dff3e8" opacity="0.7" />
            <path d="M230,0 C295,55 390,40 480,75 L480,0 Z" fill="#d3efe0" opacity="0.55" />
          </svg>
          <span className="absolute top-6 right-[290px] text-[#7bc9a5] text-[16px] opacity-65">✦</span>
          <span className="absolute top-12 right-[265px] text-[#7bc9a5] text-[11px] opacity-55">✦</span>
        </div>

        {/* Top Header */}
        <div className="relative z-10 flex items-center justify-between border-b border-[#dcefe4] pb-4 mb-6">
          <div>
            <h1 className="text-[22px] font-bold text-[#172b25] tracking-tight">
              {isCompleted ? "Phân tích hoàn tất!" : "Tiến trình phân tích AI đa phương thức"}
            </h1>
            <p className="text-[13px] text-[#75817b] mt-0.5">
              {presentationId ? `Mã phiên thuyết trình: #${presentationId}` : "Đang khởi tạo phiên phân tích"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant={isCompleted ? "success" : "primary"} withDot>
              {isCompleted ? "Đã sẵn sàng báo cáo" : "AI đang tính toán"}
            </Badge>
          </div>
        </div>

        {/* 2-Column Responsive Layout */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-6xl w-full mx-auto items-start">
          {/* CỘT TRÁI: Khung Video AI Scanning Viewport (7 cols) */}
          <div className="lg:col-span-7 flex flex-col space-y-4">
            <Card className="p-0 overflow-hidden rounded-[19px] border border-[#e5eee9] bg-[#172b25] relative group">
              <div className="relative w-full aspect-video min-h-[260px] max-h-[480px] overflow-hidden bg-black">
                {videoStreamUrl ? (
                  <video
                    src={videoStreamUrl}
                    crossOrigin="anonymous"
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-[#172b25] text-white/80 relative">
                    <div className="w-14 h-14 rounded-full bg-white/15 flex items-center justify-center mb-2">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="white">
                        <polygon points="5 3 19 12 5 21 5 3" />
                      </svg>
                    </div>
                    <span className="text-[13px] text-white/85 font-medium">
                      Video đang được AI trích xuất dữ liệu
                    </span>
                  </div>
                )}

                {/* AI Laser Scanner Overlay Effect */}
                {!isCompleted && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="w-full h-1 bg-gradient-to-r from-transparent via-[#2DD4A0] to-transparent shadow-[0_0_12px_#2DD4A0] animate-bounce opacity-80" />
                  </div>
                )}

                {/* Top Badge Overlay */}
                <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
                  <span className="bg-black/70 backdrop-blur-md text-white text-[11px] font-semibold px-3 py-1 rounded-full border border-white/15 flex items-center gap-1.5 shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-[#2DD4A0] animate-pulse" />
                    {isCompleted ? "Đã trích xuất 123 chiều đặc trưng" : "AI đang quét video trực tiếp"}
                  </span>
                </div>

                {/* Bottom Real-time Scanning Stage Subtitle */}
                <div className="absolute bottom-0 inset-x-0 p-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent z-10 text-white">
                  <div className="flex items-center gap-2 text-[12px] font-medium text-white/95">
                    <span className="text-[#2DD4A0] font-mono font-bold">[{progress}%]</span>
                    <span className="truncate">{getScanningStageText()}</span>
                  </div>
                </div>
              </div>
            </Card>

            {/* Coaching Tip Box */}
            <Card className="p-4 rounded-[19px] flex items-start gap-3.5 bg-white border border-[#e5eee9]">
              <div className="w-10 h-10 rounded-full bg-[#e0f5e9] text-[#21865d] flex items-center justify-center flex-shrink-0">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18h6" />
                  <path d="M10 22h4" />
                  <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
                </svg>
              </div>
              <div className="space-y-0.5 min-w-0">
                <p className="text-[11.5px] font-semibold text-[#68766f] uppercase tracking-wider">
                  Mẹo luyện tập hữu ích
                </p>
                <p className="text-[13px] text-[#172b25] leading-relaxed">
                  {TIPS[tipIdx]}
                </p>
              </div>
            </Card>
          </div>

          {/* CỘT PHẢI: Tiến độ Circular Progress & 7 Bước AI (5 cols) */}
          <div className="lg:col-span-5 flex flex-col space-y-4">
            {/* Progress Card */}
            <Card className="p-5 rounded-[19px] flex flex-col items-center text-center space-y-3.5 border border-[#e5eee9] bg-white">
              <CircularProgress pct={progress} />

              <div className="space-y-1">
                <h2 className="text-[17px] font-bold text-[#172b25] tracking-tight">
                  {isCompleted ? "Phân tích hoàn tất 100%!" : "Đang tổng hợp dữ liệu"}
                </h2>
                <p className="text-[12.5px] text-[#75817b] leading-relaxed">
                  {isCompleted
                    ? "Báo cáo chi tiết biểu đồ Radar và lỗi Seekbar đã sẵn sàng."
                    : "Hệ thống đang kết hợp Thị giác (MediaPipe) và Âm học (FFT/WPM)."}
                </p>
              </div>

              {errorMessage && (
                <div className="w-full p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-[12.5px] flex items-start gap-2.5 text-left overflow-hidden">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="flex-shrink-0 mt-0.5 text-[#DC2626]"
                  >
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                  <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere] leading-relaxed">
                    {errorMessage}
                  </span>
                </div>
              )}

              {/* Button xem báo cáo */}
              {onDone && (
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full justify-center text-[13.5px] font-semibold mt-2"
                  onClick={() => {
                    const targetId = presentationId || createdSessionRef.current;
                    if (targetId) {
                      onDone(targetId);
                    } else {
                      onNav("history");
                    }
                  }}
                  disabled={!isCompleted}
                >
                  {isCompleted ? "Xem báo cáo phân tích ngay ➔" : "Đang xử lý dữ liệu..."}
                </Button>
              )}
            </Card>

            {/* Analysis Workflow Steps Card */}
            <Card className="divide-y divide-[#e5eee9] overflow-hidden p-0 rounded-[19px] border border-[#e5eee9] bg-white">
              <div className="px-4 py-3 bg-[#f5faf7] border-b border-[#e5eee9]">
                <p className="text-[12px] font-bold text-[#68766f] uppercase tracking-wider">
                  Quy trình phân tích 4 tầng AI
                </p>
              </div>

              {STEP_DEFINITIONS.map(({ label, doneAt }, i) => {
                const prevDoneAt = i > 0 ? STEP_DEFINITIONS[i - 1].doneAt : 0;
                const isDone = progress >= doneAt;
                const isActive = progress >= prevDoneAt && progress < doneAt;

                return (
                  <div
                    key={i}
                    className={`flex items-center gap-3 px-4 py-2.5 text-[12.5px] transition-colors ${
                      isActive ? "bg-[#e9f4ed]/70" : "bg-white"
                    }`}
                  >
                    <StepIcon done={isDone} active={isActive} />
                    <span
                      className={`flex-1 ${
                        isDone
                          ? "text-[#69766F] line-through opacity-75"
                          : isActive
                          ? "text-[#24312B] font-semibold"
                          : "text-[#69766F]"
                      }`}
                    >
                      {label}
                    </span>

                    {isDone && <Badge variant="success">Xong</Badge>}
                    {isActive && (
                      <Badge variant="primary" withDot>
                        Đang chạy
                      </Badge>
                    )}
                  </div>
                );
              })}
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}

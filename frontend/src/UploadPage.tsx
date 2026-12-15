import { useState, useRef, useCallback, useEffect } from "react";
import Sidebar, { UserRole } from "./Sidebar";
import { Button, Card } from "./components/common";
import { presentationService, PresentationScenario } from "./services";
import presenterImg from "./assets/Admin chào mừng.png";

type UploadState = "idle" | "selected" | "uploading" | "done";

interface FileInfo {
  name: string;
  size: string;
  duration?: string;
}

const UPLOAD_TIPS = [
  {
    title: "Quay trong không gian đủ sáng",
    desc: "Hướng mặt vào camera để AI phân tích giao tiếp mắt chính xác nhất.",
  },
  {
    title: "Dùng phòng yên tĩnh",
    desc: "Giảm tiếng ồn nền để nhận diện âm lượng và từ đệm rõ ràng hơn.",
  },
  {
    title: "Nói với tốc độ tự nhiên",
    desc: "Giữ nhịp độ vừa phải — AI sẽ khuyến nghị nếu vượt quá 160 WPM.",
  },
  {
    title: "Nền phía sau đơn giản",
    desc: "Giúp MediaPipe theo dõi khuôn mặt và tư thế đầu ổn định hơn.",
  },
];

function toScenario(ctx: string): PresentationScenario {
  if (ctx.includes("Hùng biện")) return "INTERVIEW";
  if (ctx.includes("Gọi vốn") || ctx.includes("Pitching")) return "PITCHING";
  return "ACADEMIC";
}

interface UploadPageProps {
  onNav: (view: string) => void;
  onAnalyze: (id?: number | string) => void;
  userRole: UserRole;
}

export default function UploadPage({ onNav, onAnalyze, userRole }: UploadPageProps) {
  const [state, setState] = useState<UploadState>("idle");
  const [dragging, setDragging] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [file, setFile] = useState<FileInfo>({ name: "", size: "" });
  const [rawFile, setRawFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [context, setContext] = useState("Bảo vệ đồ án");
  const inputRef = useRef<HTMLInputElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  // Dọn dẹp preview object URL khi unmount
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const selectFile = (f: File) => {
    if (f.size > 100 * 1024 * 1024) {
      setErrorMessage("Dung lượng file vượt quá giới hạn cho phép (tối đa 100MB). Vui lòng chọn hoặc nén video nhỏ hơn.");
      return;
    }
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    const objectUrl = URL.createObjectURL(f);
    setRawFile(f);
    setPreviewUrl(objectUrl);
    setFile({
      name: f.name,
      size: `${(f.size / 1024 / 1024).toFixed(1)} MB`,
    });
    setState("selected");
    setErrorMessage(null);
  };

  /* Drag handlers */
  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const onDragLeave = useCallback(() => setDragging(false), []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) {
      selectFile(f);
    }
  }, []);

  /* Upload handler calling backend API */
  async function handleSend() {
    if (!rawFile) {
      setErrorMessage("Vui lòng chọn hoặc kéo thả tệp video từ máy tính của bạn trước khi gửi.");
      return;
    }

    setState("uploading");
    setUploadPct(0);
    setErrorMessage(null);

    const scenario = toScenario(context);
    const title = file.name ? file.name.replace(/\.[^/.]+$/, "") : "Bài thuyết trình";

    try {
      const res = await presentationService.uploadVideo(
        rawFile,
        title,
        scenario,
        (pct) => setUploadPct(pct)
      );
      setState("done");
      setTimeout(() => onAnalyze(res.id), 600);
    } catch (err: any) {
      console.warn("[UploadPage] Lỗi tải lên video:", err);
      setState("selected");
      setErrorMessage(err.message || "Không thể tải lên file video này. Vui lòng thử lại.");
    }
  }

  function handleRemove() {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setRawFile(null);
    setPreviewUrl(null);
    setFile({ name: "", size: "" });
    setState("idle");
    setUploadPct(0);
    setErrorMessage(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  const isUploading = state === "uploading";
  const isDone = state === "done";

  return (
    <div
      className="flex h-screen overflow-hidden font-[Inter,sans-serif] text-[#172b25]"
      style={{
        background:
          "radial-gradient(ellipse at 80% 0%, #e7f7ee 0%, #f5faf7 38%, #f4faf6 75%)",
      }}
    >
      <Sidebar userRole={userRole} activeItem="upload" onNav={onNav} />

      {/* ── MAIN CONTENT ──────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto relative">
        {/* Soft decorative top-right pastel wave */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 w-[480px] h-[160px] overflow-hidden opacity-70"
        >
          <svg viewBox="0 0 480 160" className="w-full h-full" preserveAspectRatio="none">
            <path d="M110,0 C190,65 320,30 480,100 L480,0 Z" fill="#dff3e8" opacity="0.7" />
            <path d="M230,0 C295,55 390,40 480,75 L480,0 Z" fill="#d3efe0" opacity="0.55" />
          </svg>
        </div>

        {/* Top Header */}
        <header className="relative z-10 max-w-[1600px] w-full mx-auto px-6 sm:px-8 pt-5 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-[24px] sm:text-[26px] font-bold text-[#172b25] tracking-tight leading-tight">
              Tải lên video thuyết trình
            </h1>
            <p className="text-[13.5px] text-[#75817b] mt-0.5">
              Chọn ngữ cảnh và tải video lên để AI phân tích đa phương thức
            </p>
          </div>

          {/* Clean Step Indicator */}
          <div className="hidden sm:flex items-center gap-2.5 bg-white/95 border border-[#e5eee9] rounded-full px-4 py-2">
            {[
              { n: 1, label: "Tải lên & Xem lại", done: state !== "idle" },
              { n: 2, label: "Phân tích AI", done: isDone },
              { n: 3, label: "Báo cáo chi tiết", done: false },
            ].map(({ n, label, done }, i) => (
              <div key={n} className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11.5px] font-bold transition-colors ${
                      done
                        ? "bg-[#176b4b] text-white"
                        : "bg-[#edf7f1] text-[#286b50] border border-[#d7e9de]"
                    }`}
                  >
                    {done ? "✓" : n}
                  </div>
                  <span
                    className={`text-[12.5px] font-medium ${
                      done ? "text-[#172b25] font-semibold" : "text-[#75817b]"
                    }`}
                  >
                    {label}
                  </span>
                </div>
                {i < 2 && <div className="w-4 h-px bg-[#dcefe4]" />}
              </div>
            ))}
          </div>
        </header>

        {/* Main 2-Column Hero Layout + Bottom Tips */}
        <div className="relative z-10 max-w-[1600px] w-full mx-auto px-6 sm:px-8 pb-6 pt-2 flex-1 flex flex-col justify-between gap-5">
          {/* Hidden File Input */}
          <input
            ref={inputRef}
            type="file"
            accept=".mp4,.webm,.avi,.mov"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                selectFile(f);
              }
            }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left Illustration Column (5 cols) */}
            <div className="hidden lg:flex lg:col-span-5 items-center justify-center">
              <img
                src={presenterImg}
                alt="Minh họa thuyết trình AI Coach"
                className="w-full max-w-[360px] max-h-[340px] object-contain mix-blend-multiply select-none"
              />
            </div>

            {/* Right Upload Workflow Column (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              {/* Context Selector Card */}
              <Card className="p-4 sm:p-5 rounded-[19px] bg-white border-[#e5eee9] flex flex-col sm:flex-row sm:items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-[#e0f5e9] text-[#21865d] flex items-center justify-center flex-shrink-0">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div className="flex-1">
                  <label className="block text-[12px] font-semibold text-[#68766f] uppercase tracking-wider mb-1.5">
                    Ngữ cảnh thuyết trình
                  </label>
                  <select
                    value={context}
                    onChange={(e) => setContext(e.target.value)}
                    className="w-full h-10 bg-[#f5faf7] border border-[#dcefe4] text-[#172b25] text-[13.5px] font-medium rounded-xl px-3.5 outline-none focus:border-[#176b4b] focus:ring-1 focus:ring-[#176b4b] transition-colors cursor-pointer"
                  >
                    <option>Bảo vệ đồ án</option>
                    <option>Gọi vốn (Pitching)</option>
                    <option>Hùng biện</option>
                  </select>
                </div>
              </Card>

              {errorMessage && (
                <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-[13px] flex items-center gap-2.5 animate-fade-in">
                  <span>⚠️</span>
                  <span className="font-medium">{errorMessage}</span>
                </div>
              )}

              {/* Drop Zone Area (khi chưa chọn file) */}
              {state === "idle" && (
                <div
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  onDrop={onDrop}
                  onClick={() => inputRef.current?.click()}
                  className={`relative overflow-hidden rounded-[19px] border-2 border-dashed p-8 sm:p-10 text-center transition-all ${
                    dragging
                      ? "border-[#176b4b] bg-[#e9f4ed]/70 scale-[1.01]"
                      : "border-[#cfe5d8] bg-white hover:bg-[#f5faf7] hover:border-[#21865d] cursor-pointer"
                  }`}
                >
                  <div className="relative z-10 flex flex-col items-center justify-center gap-3.5">
                    <div className="w-14 h-14 rounded-full bg-[#e0f5e9] text-[#176b4b] flex items-center justify-center">
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M7 16a4 4 0 0 1-.88-7.903A5 5 0 1 1 15.9 6L16 6a5 5 0 0 1 1 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-[16px] font-bold text-[#172b25]">
                        {dragging ? "Thả tệp video vào đây" : "Kéo thả video vào đây, hoặc bấm để duyệt tệp"}
                      </p>
                      <p className="text-[13px] text-[#75817b]">
                        Hỗ trợ định dạng MP4, WebM, AVI, MOV · Dung lượng tối đa 100 MB
                      </p>
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          inputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#176b4b] text-white text-[13.5px] font-semibold hover:bg-[#14583e] transition-all cursor-pointer"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M8 5.5v13l10.5-6.5L8 5.5z" />
                        </svg>
                        Chọn tệp video từ máy tính
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Video Preview & File Details Player (Khi đã chọn video) */}
              {(state === "selected" || isUploading || isDone) && (
                <Card className="p-4 sm:p-5 space-y-4 rounded-[19px] bg-white border border-[#e5eee9]">
                <div className="flex items-center justify-between border-b border-[#DCE5DF] pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#276749] animate-pulse" />
                    <span className="text-[13px] font-bold text-[#24312B] uppercase tracking-wider">
                      Xem lại video vừa chọn
                    </span>
                  </div>

                  {state === "selected" && (
                    <button
                      type="button"
                      onClick={handleRemove}
                      className="text-[12px] font-medium text-[#C24141] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M18 6L6 18M6 6l12 12"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span>Chọn tệp khác</span>
                    </button>
                  )}
                </div>

                {/* Khung trình chiếu xem lại video thật (16:9) */}
                {previewUrl && (
                  <div
                    className="rounded-xl overflow-hidden bg-black border border-[#DCE5DF] relative group shadow-inner"
                    style={{ aspectRatio: "16/9" }}
                  >
                    <video
                      ref={previewVideoRef}
                      src={previewUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-contain"
                      onLoadedMetadata={(e) => {
                        const d = e.currentTarget.duration;
                        if (d && !isNaN(d) && isFinite(d)) {
                          const m = Math.floor(d / 60);
                          const s = Math.floor(d % 60);
                          setFile((prev) => ({
                            ...prev,
                            duration: `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`,
                          }));
                        }
                      }}
                    />
                  </div>
                )}

                {/* File Meta Info */}
                <div className="flex items-center justify-between text-[12.5px] bg-[#F5F7F6] p-3 rounded-lg border border-[#DCE5DF]">
                  <div className="flex items-center gap-2 truncate">
                    <span className="font-semibold text-[#24312B] truncate font-mono">
                      {file.name}
                    </span>
                    <span className="text-[#69766F]">({file.size})</span>
                  </div>
                  {file.duration && (
                    <span className="text-[#276749] font-semibold font-mono flex-shrink-0 bg-white px-2 py-0.5 rounded border border-[#DCE5DF]">
                      Thời lượng: {file.duration}
                    </span>
                  )}
                </div>

                {/* Upload Progress Bar */}
                {(isUploading || isDone) && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex justify-between text-[12px] font-medium">
                      <span className={isDone ? "text-[#276749] font-semibold" : "text-[#24312B]"}>
                        {isDone ? "Tải lên máy chủ thành công!" : `Đang tải video lên hệ thống... ${uploadPct}%`}
                      </span>
                      <span className="text-[#69766F] font-mono">{uploadPct}%</span>
                    </div>
                    <div className="h-2 bg-[#DCE5DF] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#276749] rounded-full transition-all duration-200"
                        style={{ width: `${uploadPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Action Button */}
                {state === "selected" && (
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full justify-center text-[14px] font-semibold py-3"
                    onClick={handleSend}
                  >
                    Gửi để phân tích AI
                  </Button>
                )}

                {isDone && (
                  <div className="flex items-center justify-center gap-2.5 bg-[#E8F1EB] border border-[#D4E5D9] rounded-xl p-3.5 text-[13px] text-[#276749] font-medium">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#276749] animate-pulse" />
                    Đang chuyển hướng sang tiến trình phân tích AI đa phương thức...
                  </div>
                )}
                </Card>
              )}
            </div>
          </div>

          {/* Bottom Useful Tips Panel */}
          <section className="bg-white/95 rounded-[19px] border border-[#e5eee9] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-[#e0f5e9] text-[#176b4b] flex items-center justify-center">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18h6" />
                  <path d="M10 22h4" />
                  <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
                </svg>
              </span>
              <h2 className="text-[14.5px] font-bold text-[#172b25]">Mẹo hữu ích</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {UPLOAD_TIPS.map((tip, i) => (
                <div
                  key={i}
                  className="bg-[#f5faf7] rounded-2xl border border-[#e5eee9] p-3.5 flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#e0f5e9] text-[#176b4b] flex items-center justify-center flex-shrink-0 mt-0.5">
                    {i === 0 ? (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                        <circle cx="12" cy="13" r="4" />
                      </svg>
                    ) : i === 1 ? (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                        <line x1="12" y1="19" x2="12" y2="23" />
                      </svg>
                    ) : i === 2 ? (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="20" x2="18" y2="10" />
                        <line x1="12" y1="20" x2="12" y2="4" />
                        <line x1="6" y1="20" x2="6" y2="14" />
                      </svg>
                    ) : (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="3" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <path d="M21 15l-5-5L5 21" />
                      </svg>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#172b25] leading-snug">
                      {tip.title}
                    </p>
                    <p className="text-[12px] text-[#75817b] leading-relaxed mt-0.5">
                      {tip.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Soft bottom rolling pastel hills */}
        <div
          aria-hidden="true"
          className="pointer-events-none mt-auto w-full h-14 overflow-hidden opacity-70"
        >
          <svg viewBox="0 0 1440 56" className="w-full h-full" preserveAspectRatio="none">
            <path
              d="M0,40 C260,10 520,50 820,26 C1080,6 1280,40 1440,20 L1440,56 L0,56 Z"
              fill="#e4f5eb"
            />
          </svg>
        </div>
      </main>
    </div>
  );
}

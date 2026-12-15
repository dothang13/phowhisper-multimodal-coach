import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar, { UserRole } from "./Sidebar";
import { getStoredSessions, deleteStoredSession } from "./mocks/mockHistory";
import { Button, Card, Badge } from "./components/common";
import { presentationService } from "./services";

function MiniBar({ value }: { value: number }) {
  return (
    <div className="h-1.5 bg-[#DCE5DF] rounded-full overflow-hidden">
      <div
        className="h-full rounded-full bg-[#276749]"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

interface HistorySessionItem {
  id: string | number;
  title: string;
  context: string;
  date: string;
  duration: string;
  score: number;
  trend: number | null;
  eyeContact: number;
  wpm: number;
  fillerWords: number;
  status?: string;
}

interface HistoryPageProps {
  onNav: (view: string) => void;
  onViewReport: (id: string | number) => void;
  userRole: UserRole;
}

export default function HistoryPage({
  onNav,
  onViewReport,
  userRole,
}: HistoryPageProps) {
  const navigate = useNavigate();
  const [activeFilter, setActiveFilter] = useState("Tất cả");
  const [expandedId, setExpandedId] = useState<string | number | null>(null);
  const [sessions, setSessions] = useState<HistorySessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingMockData, setUsingMockData] = useState(false);
  const [deletingId, setDeletingId] = useState<string | number | null>(null);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<HistorySessionItem | null>(null);
  const [retryingId, setRetryingId] = useState<string | number | null>(null);
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [savingTitle, setSavingTitle] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);

  async function handleSaveTitle(id: string | number) {
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      showToast("Tiêu đề không được để trống.", "error");
      return;
    }
    setSavingTitle(true);
    try {
      if (!usingMockData) {
        await presentationService.updateTitle(id, trimmed);
      }
      setSessions((prev) =>
        prev.map((item) => (item.id === id ? { ...item, title: trimmed } : item))
      );
      setEditingId(null);
      showToast("Đã đổi tên phiên thuyết trình!");
    } catch (err: any) {
      showToast(err?.message || "Không thể đổi tên phiên thuyết trình.", "error");
    } finally {
      setSavingTitle(false);
    }
  }

  function showToast(msg: string, type: "success" | "error" = "success") {
    setToast({ msg, type });
    window.setTimeout(() => setToast(null), 3200);
  }

  async function handleRetrySession(id: string | number) {
    setRetryingId(id);
    try {
      await presentationService.retryPresentation(id);
      navigate(`/analyzing?id=${id}`);
    } catch (err: any) {
      showToast(err?.message || "Không thể khởi chạy phân tích lại. Vui lòng thử lại.", "error");
    } finally {
      setRetryingId(null);
    }
  }

  async function confirmDeleteSession() {
    if (!confirmDeleteItem) return;
    const targetId = confirmDeleteItem.id;
    setDeletingId(targetId);
    try {
      if (usingMockData) {
        deleteStoredSession(targetId);
      } else {
        await presentationService.deletePresentation(targetId);
      }
      setSessions((prev) => prev.filter((item) => item.id !== targetId));
      if (expandedId === targetId) setExpandedId(null);
      setConfirmDeleteItem(null);
      showToast("Đã xóa phiên luyện tập thành công!");
    } catch (err: any) {
      setConfirmDeleteItem(null);
      showToast(err?.message || "Không thể xóa phiên thuyết trình. Vui lòng thử lại.", "error");
    } finally {
      setDeletingId(null);
    }
  }

  useEffect(() => {
    let isSubscribed = true;
    presentationService
      .getHistory()
      .then((items) => {
        if (!isSubscribed) return;
        setUsingMockData(false);
        const mapped: HistorySessionItem[] = (items || []).map((p, idx) => {
          const scenarioMap: Record<string, string> = {
            ACADEMIC: "Bảo vệ đồ án",
            PITCHING: "Gọi vốn (Pitching)",
            INTERVIEW: "Hùng biện",
          };
          const ctx = scenarioMap[p.scenario] || "Bảo vệ đồ án";
          const dateObj = new Date(p.created_at);
          const dateStr = !isNaN(dateObj.getTime())
            ? `${dateObj.getDate()} Th${dateObj.getMonth() + 1}, ${dateObj.getFullYear()}`
            : "Hôm nay";

          return {
            id: p.id,
            title: p.title,
            context: ctx,
            date: dateStr,
            duration: p.duration || "00:00",
            score: Math.round(p.total_score || (p.status === "COMPLETED" ? 85 : 0)),
            trend:
              idx < items.length - 1 && p.total_score && items[idx + 1].total_score
                ? Math.round(p.total_score - (items[idx + 1].total_score || 0))
                : null,
            eyeContact: Math.round(p.eye_contact_score || 0),
            wpm: p.wpm || 0,
            fillerWords: p.filler_words_count ?? 0,
            status: p.status,
          };
        });
        setSessions(mapped);
        setLoading(false);
      })
      .catch((err) => {
        console.warn("[HistoryPage] Không thể lấy lịch sử từ API, dùng mock data:", err);
        setUsingMockData(true);
        setSessions(getStoredSessions());
        setLoading(false);
      });

    return () => {
      isSubscribed = false;
    };
  }, []);

  const filters = [
    "Tất cả",
    "Bảo vệ đồ án",
    "Gọi vốn (Pitching)",
    "Hùng biện",
  ];

  const filtered =
    activeFilter === "Tất cả"
      ? sessions
      : sessions.filter((s) => s.context === activeFilter);

  const completedSessions = sessions.filter(
    (s) => s.status !== "FAILED" && s.status !== "PENDING" && s.status !== "PROCESSING"
  );
  const scoredSessions = completedSessions.filter((s) => typeof s.score === "number" && s.score > 0);
  const avgHistoryScore =
    scoredSessions.length > 0
      ? Math.round(scoredSessions.reduce((acc, s) => acc + s.score, 0) / scoredSessions.length)
      : 0;
  const bestHistoryScore =
    scoredSessions.length > 0
      ? Math.max(...scoredSessions.map((s) => s.score))
      : 0;

  const historyKpis = [
    {
      label: "Tổng số phiên",
      value: String(sessions.length),
      sub: "Đã lưu trong lịch sử",
      tone: "mint" as const,
      deco: "wave" as const,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
          <path d="M8 5.5v13l10.5-6.5L8 5.5z" />
        </svg>
      ),
    },
    {
      label: "Đã hoàn tất",
      value: String(completedSessions.length),
      sub: "Sẵn sàng xem báo cáo",
      tone: "mint" as const,
      deco: "clock" as const,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <polyline points="22 4 12 14.01 9 11.01" />
        </svg>
      ),
    },
    {
      label: "Điểm trung bình",
      value: `${avgHistoryScore}/100`,
      sub: "Trên các phiên đã chấm",
      tone: "amber" as const,
      deco: "bars" as const,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
          <path d="M4 22h16" />
          <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
        </svg>
      ),
    },
    {
      label: "Điểm cao nhất",
      value: `${bestHistoryScore}/100`,
      sub: "Thành tích nổi bật",
      tone: "mint" as const,
      deco: "arrow" as const,
      highlight: true,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 17l6-6 4 4 8-8" />
          <path d="M14 7h7v7" />
        </svg>
      ),
    },
  ];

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
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto relative">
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

        <div className="relative z-10 max-w-[1600px] w-full mx-auto px-6 sm:px-8 pt-5 pb-6 space-y-5 flex-1">
          {/* Header */}
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-[24px] sm:text-[26px] font-bold text-[#172b25] tracking-tight leading-tight">
                  Lịch sử luyện tập
                </h1>
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#edf7f1] border border-[#d7e9de] text-[#286b50] text-[12px] font-semibold">
                  Tổng số: {sessions.length} phiên
                </span>
              </div>
              <p className="text-[13.5px] text-[#75817b] mt-0.5">
                Xem lại toàn bộ bài thuyết trình đã phân tích và mở báo cáo chi tiết
              </p>
            </div>

            <Button
              variant="primary"
              size="sm"
              onClick={() => onNav("upload")}
              className="rounded-xl px-4 py-2.5 bg-[#176b4b] hover:bg-[#14583e] border-[#176b4b] text-[13px] font-semibold self-start sm:self-auto"
              leftIcon={<span className="text-base font-bold leading-none">+</span>}
            >
              Phiên mới
            </Button>
          </header>

          {/* 4 Compact Pastel KPI Summary Cards (Real Data) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {historyKpis.map(({ label, value, sub, tone, deco, highlight, icon }) => (
              <div
                key={label}
                className="relative overflow-hidden bg-white border border-[#e5eee9] rounded-[17px] p-4 flex items-center gap-3.5 transition-colors hover:border-[#21865d]/50"
              >
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 z-10 ${
                    tone === "amber"
                      ? "bg-[#fff4df] text-[#e5a126]"
                      : "bg-[#e0f5e9] text-[#21865d]"
                  }`}
                >
                  {icon}
                </div>

                <div className="min-w-0 flex-1 z-10 space-y-0.5">
                  <p className="text-[12.5px] font-medium text-[#68766f]">{label}</p>
                  <p
                    className={`text-[21px] sm:text-[22px] font-bold tracking-tight leading-tight ${
                      highlight ? "text-[#176b4b]" : "text-[#172b25]"
                    }`}
                  >
                    {value}
                  </p>
                  <p className="text-[11.5px] font-medium text-[#20865b]">{sub}</p>
                </div>

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 bottom-0 overflow-hidden"
                >
                  {deco === "wave" && (
                    <svg width="88" height="50" viewBox="0 0 96 56" fill="none">
                      <path d="M10 56C25 22 65 12 96 28V56H10Z" fill="#ebf8f1" />
                    </svg>
                  )}
                  {deco === "bars" && (
                    <svg width="70" height="48" viewBox="0 0 78 54" fill="none" className="mr-2.5">
                      <rect x="8" y="30" width="12" height="24" rx="3" fill="#eef8f2" />
                      <rect x="26" y="18" width="12" height="36" rx="3" fill="#e5f4ec" />
                      <rect x="44" y="6" width="12" height="48" rx="3" fill="#dcf1e6" />
                    </svg>
                  )}
                  {deco === "clock" && (
                    <svg width="68" height="64" viewBox="0 0 76 72" fill="none" className="-mr-2 -mb-3">
                      <circle cx="44" cy="42" r="28" fill="#edf9f2" stroke="#d5eee0" strokeWidth="4" />
                      <path d="M44 26v16l10 6" stroke="#c8e8d6" strokeWidth="4" strokeLinecap="round" />
                    </svg>
                  )}
                  {deco === "arrow" && (
                    <svg width="94" height="62" viewBox="0 0 104 70" fill="none">
                      <path d="M12 70C32 32 68 20 104 34V70H12Z" fill="#ebf8f1" />
                      <path d="M30 56C52 44 68 32 88 18" stroke="#cbead8" strokeWidth="4.5" strokeLinecap="round" />
                      <path d="M76 16l13 1-3 13" stroke="#cbead8" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
              </div>
            ))}
          </section>

          {/* ── Session List & Filters Panel ─────────────────── */}
          <section className="bg-white border border-[#e5eee9] rounded-[19px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#e5eee9]">
              <div className="flex items-center gap-2.5 flex-wrap">
                {filters.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setActiveFilter(f)}
                    className={`text-[12.5px] font-medium px-3.5 py-1.5 rounded-full border transition-all ${
                      activeFilter === f
                        ? "bg-[#176b4b] text-white border-[#176b4b] font-semibold"
                        : "bg-[#f5faf7] text-[#68766f] border-[#dcefe4] hover:bg-[#edf7f1] hover:text-[#176b4b]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <span className="text-[12.5px] text-[#75817b] font-medium">
                Đang hiển thị {filtered.length}/{sessions.length} phiên
              </span>
            </div>

            {/* Empty State if no sessions match filter */}
            {filtered.length === 0 ? (
              <Card className="p-8 rounded-[19px] bg-white border-[#e5eee9] text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-[#e0f5e9] text-[#176b4b] flex items-center justify-center mx-auto text-xl">
                  📁
                </div>
                <div className="space-y-1">
                  <p className="text-[14.5px] font-semibold text-[#172b25]">
                    Chưa có phiên luyện tập nào trong mục này
                  </p>
                  <p className="text-[12.5px] text-[#75817b] max-w-sm mx-auto">
                    Bạn có thể bắt đầu phiên luyện tập mới ngay bây giờ để nhận phân tích chi tiết từ AI Coach.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => onNav("upload")}
                  className="mt-2 rounded-xl bg-[#176b4b] hover:bg-[#14583e]"
                >
                  Bắt đầu phiên luyện tập
                </Button>
              </Card>
            ) : (
              /* Session Rows */
              <div className="space-y-2.5">
                {filtered.map((s) => {
                  const expanded = expandedId === s.id;
                  return (
                    <div
                      key={s.id}
                      className="overflow-hidden rounded-[16px] bg-white border border-[#e6efe9] hover:border-[#21865d]/45 transition-all"
                    >
                      {/* Main Row */}
                      <div
                        className="flex items-center gap-4 px-5 py-3.5 cursor-pointer hover:bg-[#f6fbf8] transition-colors"
                        onClick={() => setExpandedId(expanded ? null : s.id)}
                      >
                        {/* Score Badge */}
                        <div className="w-12 h-12 rounded-full bg-[#dff3e8] flex items-center justify-center flex-shrink-0">
                          <span className="text-[17px] font-bold text-[#176b4b] leading-none tabular-nums">
                            {s.score}
                          </span>
                        </div>

                        {/* Title + Context + Metadata */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <p className="text-[15.5px] font-semibold text-[#172b25] truncate leading-snug">
                              {s.title}
                            </p>
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#e3f4eb] text-[#1f7a53] text-[12px] font-semibold leading-tight">
                              {s.context}
                            </span>
                            {(s.status === "PENDING" || s.status === "PROCESSING") && (
                              <Badge variant="primary" withDot>Đang phân tích</Badge>
                            )}
                            {s.status === "FAILED" && (
                              <Badge variant="danger">Thất bại</Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[13px] text-[#68766f] mt-1 flex-wrap">
                            <span className="inline-flex items-center gap-1.5">
                              <svg
                                width="13"
                                height="13"
                                viewBox="0 0 16 16"
                                fill="none"
                                className="text-[#7b8982] flex-shrink-0"
                              >
                                <rect
                                  x="2"
                                  y="3"
                                  width="12"
                                  height="11"
                                  rx="2"
                                  stroke="currentColor"
                                  strokeWidth="1.4"
                                />
                                <path
                                  d="M2 6.5h12M5.5 1.8v2.4M10.5 1.8v2.4"
                                  stroke="currentColor"
                                  strokeWidth="1.4"
                                  strokeLinecap="round"
                                />
                              </svg>
                              <span>{s.date}</span>
                            </span>
                            <span className="text-[#9aa7a0]">•</span>
                            <span className="tabular-nums">{s.duration}</span>
                            {s.trend !== null && s.trend !== 0 && (
                              <>
                                <span className="text-[#9aa7a0]">•</span>
                                <span
                                  className={`font-semibold ${
                                    s.trend > 0 ? "text-[#1f7a53]" : "text-[#c05621]"
                                  }`}
                                >
                                  {s.trend > 0 ? `↑ +${s.trend}` : `↓ ${s.trend}`} điểm so với trước
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {s.status === "PENDING" || s.status === "PROCESSING" ? (
                            <Button
                              variant="primary"
                              size="sm"
                              className="h-9 px-3.5 rounded-xl text-[13px] font-semibold"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/analyzing?id=${s.id}`);
                              }}
                            >
                              Theo dõi
                            </Button>
                          ) : s.status === "FAILED" ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              className="h-9 px-3.5 rounded-xl text-[13px] font-semibold"
                              disabled={retryingId === s.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRetrySession(s.id);
                              }}
                            >
                              {retryingId === s.id ? "Đang gửi..." : "Thử lại"}
                            </Button>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onViewReport(s.id);
                              }}
                              className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl bg-white border border-[#dce6e0] hover:border-[#176b4b]/40 hover:bg-[#f4faf6] text-[#172b25] text-[13px] font-semibold transition-colors"
                            >
                              <svg
                                width="14"
                                height="14"
                                viewBox="0 0 16 16"
                                fill="none"
                                className="text-[#54645c]"
                              >
                                <path
                                  d="M4.5 2h5.2L13 5.3V13a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 13V3.5A1.5 1.5 0 0 1 4.5 2z"
                                  stroke="currentColor"
                                  strokeWidth="1.4"
                                  strokeLinejoin="round"
                                />
                                <path
                                  d="M5.5 8.5h5M5.5 11h3.5"
                                  stroke="currentColor"
                                  strokeWidth="1.4"
                                  strokeLinecap="round"
                                />
                              </svg>
                              Xem chi tiết
                            </button>
                          )}
                          <button
                            type="button"
                            title="Xóa phiên luyện tập"
                            aria-label="Xóa phiên luyện tập"
                            disabled={deletingId === s.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteItem(s);
                            }}
                            className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-[#e5ece7] bg-white text-[#75817b] hover:text-[#c53030] hover:bg-[#fff5f5] hover:border-[#fed7d7] transition-colors disabled:opacity-50"
                          >
                            {deletingId === s.id ? (
                              <span className="text-[11px] font-semibold">...</span>
                            ) : (
                              <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
                                <path
                                  d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14Z"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                                <path
                                  d="M10 11v6M14 11v6"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                  strokeLinecap="round"
                                />
                              </svg>
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label="Mở rộng chi tiết phiên"
                            className="h-8 w-7 inline-flex items-center justify-center rounded-lg text-[#75817b] hover:text-[#172b25]"
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 14 14"
                              fill="none"
                              className={`transition-transform duration-200 ${
                                expanded ? "rotate-180" : ""
                              }`}
                            >
                              <path
                                d="M3 5l4 4 4-4"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </button>
                        </div>
                      </div>

                      {/* Expanded Detail Panel */}
                      {expanded && (
                        <div className="border-t border-[#e5eee9] px-4 sm:px-5 py-4 bg-[#f5faf7] space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {[
                              {
                                label: "Giao tiếp mắt",
                                value: s.eyeContact,
                                unit: "%",
                                bar: true,
                              },
                              {
                                label: "Tốc độ nói",
                                value: s.wpm,
                                unit: " WPM",
                                bar: false,
                              },
                              {
                                label: "Từ đệm phát hiện",
                                value: s.fillerWords,
                                unit: " từ",
                                bar: false,
                              },
                            ].map(({ label, value, unit, bar }) => (
                              <div
                                key={label}
                                className="bg-white rounded-xl border border-[#DCE5DF] p-3 space-y-1"
                              >
                                <p className="text-[11.5px] text-[#69766F] font-medium">
                                  {label}
                                </p>
                                <p className="text-[16px] font-bold text-[#24312B] leading-none">
                                  {value}
                                  <span className="text-[11.5px] font-medium text-[#69766F] ml-0.5">
                                    {unit}
                                  </span>
                                </p>
                                {bar && <MiniBar value={value as number} />}
                              </div>
                            ))}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            {editingId === s.id ? (
                              <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                                <input
                                  type="text"
                                  value={editingTitle}
                                  onChange={(e) => setEditingTitle(e.target.value)}
                                  className="flex-1 h-8 px-2.5 text-[12.5px] bg-white border border-[#276749] rounded-lg outline-none text-[#24312B]"
                                  placeholder="Nhập tiêu đề mới..."
                                />
                                <Button
                                  variant="primary"
                                  size="sm"
                                  disabled={savingTitle}
                                  onClick={() => handleSaveTitle(s.id)}
                                >
                                  {savingTitle ? "..." : "Lưu"}
                                </Button>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  disabled={savingTitle}
                                  onClick={() => setEditingId(null)}
                                >
                                  Hủy
                                </Button>
                              </div>
                            ) : (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setEditingId(s.id);
                                  setEditingTitle(s.title);
                                }}
                              >
                                Đổi tên
                              </Button>
                            )}
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => onViewReport(s.id)}
                            >
                              Mở báo cáo đầy đủ →
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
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

      {/* Modal xác nhận xóa phiên luyện tập */}
      {confirmDeleteItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[#24312B]/40 backdrop-blur-sm"
            onClick={() => !deletingId && setConfirmDeleteItem(null)}
          />
          <Card className="relative bg-white w-full max-w-sm p-6 space-y-4 z-10 border-[#DCE5DF]">
            <h3 className="text-[16px] font-bold text-[#24312B] leading-snug">
              Xóa phiên luyện tập?
            </h3>
            <p className="text-[12.5px] text-[#69766F] leading-relaxed">
              Bạn sắp xóa phiên{" "}
              <span className="font-semibold text-[#24312B]">
                {confirmDeleteItem.title}
              </span>{" "}
              cùng video và báo cáo phân tích liên quan. Hành động này không thể
              hoàn tác.
            </p>
            <div className="flex gap-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="flex-1 justify-center"
                disabled={Boolean(deletingId)}
                onClick={() => setConfirmDeleteItem(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                className="flex-1 justify-center"
                disabled={Boolean(deletingId)}
                onClick={confirmDeleteSession}
              >
                {deletingId ? "Đang xóa..." : "Xác nhận xóa"}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Toast thông báo */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 text-white text-[12.5px] font-medium px-4 py-3 rounded-xl border border-white/10 animate-fade-in ${
            toast.type === "error" ? "bg-[#991B1B]" : "bg-[#24312B]"
          }`}
        >
          <span className="bg-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold text-[#276749]">
            {toast.type === "error" ? "!" : "✓"}
          </span>
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}

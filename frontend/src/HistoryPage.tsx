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

  return (
    <div className="flex h-screen bg-[#F5F7F6] overflow-hidden font-[Inter,sans-serif] text-[#24312B]">
      <Sidebar userRole={userRole} activeItem="history" onNav={onNav} />

      {/* ── MAIN CONTENT ──────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Header */}
        <header className="bg-white border-b border-[#DCE5DF] px-6 sm:px-8 py-5 flex-shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-[18px] font-bold text-[#24312B] tracking-tight leading-tight">
                  Lịch sử luyện tập
                </h1>
                <Badge variant="neutral">Tổng số: {sessions.length} phiên</Badge>
              </div>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => onNav("upload")}
              leftIcon={<span className="text-base font-bold leading-none">+</span>}
            >
              Phiên mới
            </Button>
          </div>
        </header>

        {/* Content Body */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* ── Session List & Filters ─────────────────── */}
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-[14px] font-semibold text-[#24312B]">
                Danh sách các phiên luyện tập
              </h2>
              <span className="text-[12px] text-[#69766F]">
                Đang hiển thị {filtered.length}/{sessions.length} phiên
              </span>
            </div>

            {/* Filter Pills */}
            <div className="flex gap-2 flex-wrap">
              {filters.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setActiveFilter(f)}
                  className={`text-[12px] font-medium px-3 py-1.5 rounded-lg border transition-all ${
                    activeFilter === f
                      ? "bg-[#276749] text-white border-[#276749]"
                      : "bg-white text-[#69766F] border-[#DCE5DF] hover:bg-[#F5F7F6] hover:text-[#24312B]"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {/* Empty State if no sessions match filter */}
            {filtered.length === 0 ? (
              <Card className="p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-[#E8F1EB] text-[#276749] flex items-center justify-center mx-auto text-xl">
                  📁
                </div>
                <div className="space-y-1">
                  <p className="text-[14px] font-semibold text-[#24312B]">
                    Chưa có phiên luyện tập nào trong mục này
                  </p>
                  <p className="text-[12px] text-[#69766F] max-w-sm mx-auto">
                    Bạn có thể bắt đầu phiên luyện tập mới ngay bây giờ để nhận phân tích chi tiết từ AI Coach.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => onNav("upload")}
                  className="mt-2"
                >
                  Bắt đầu phiên luyện tập
                </Button>
              </Card>
            ) : (
              /* Session Rows */
              <div className="space-y-3">
                {filtered.map((s) => {
                  const expanded = expandedId === s.id;
                  return (
                    <Card
                      key={s.id}
                      className="overflow-hidden transition-all p-0"
                    >
                      {/* Main Row */}
                      <div
                        className="flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 cursor-pointer hover:bg-[#F5F7F6]/50 transition-colors"
                        onClick={() => setExpandedId(expanded ? null : s.id)}
                      >
                        {/* Score Badge */}
                        <div className="w-10 h-10 rounded-xl bg-[#E8F1EB] border border-[#D4E5D9] flex flex-col items-center justify-center flex-shrink-0">
                          <span className="text-[14px] font-bold text-[#276749] leading-none">
                            {s.score}
                          </span>
                        </div>

                        {/* Title + Context */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-[13.5px] font-semibold text-[#24312B] truncate">
                              {s.title}
                            </p>
                            <Badge variant="neutral">{s.context}</Badge>
                            {(s.status === "PENDING" || s.status === "PROCESSING") && (
                              <Badge variant="primary" withDot>Đang phân tích</Badge>
                            )}
                            {s.status === "FAILED" && (
                              <Badge variant="danger">Thất bại</Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11.5px] text-[#69766F] mt-1 flex-wrap">
                            <span>{s.date}</span>
                            <span>·</span>
                            <span className="font-mono">{s.duration}</span>
                            {s.trend !== null && s.trend !== 0 && (
                              <>
                                <span>·</span>
                                <span className="text-[#276749] font-medium">
                                  {s.trend > 0 ? `+${s.trend}` : s.trend} điểm so với trước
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
                              disabled={retryingId === s.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRetrySession(s.id);
                              }}
                            >
                              {retryingId === s.id ? "Đang gửi..." : "Thử lại"}
                            </Button>
                          ) : (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                onViewReport(s.id);
                              }}
                            >
                              Xem chi tiết
                            </Button>
                          )}
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={deletingId === s.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteItem(s);
                            }}
                          >
                            {deletingId === s.id ? "..." : "Xóa"}
                          </Button>
                          <button
                            type="button"
                            aria-label="Mở rộng chi tiết phiên"
                            className="p-1 rounded-md text-[#69766F] hover:text-[#24312B]"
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
                        <div className="border-t border-[#DCE5DF] px-4 sm:px-5 py-4 bg-[#F5F7F6]/40 space-y-3">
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
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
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

import { useState, useMemo, useEffect, useCallback } from "react";
import Sidebar from "./Sidebar";
import { Button } from "./components/common";
import { ServerLogItem, LogLevel } from "./types";
import { adminService } from "./services";

const PAGE_SIZE = 15;

/* ── Log Level Badge Helper ───────────────────────────────────────── */
function LogLevelBadge({ level }: { level: LogLevel }) {
  switch (level) {
    case "ERROR":
      return (
        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#fff0f0] text-[#C24141] font-semibold text-[11.5px]">
          ERROR
        </span>
      );
    case "WARNING":
      return (
        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#fef5e4] text-[#B7791F] font-semibold text-[11.5px]">
          WARN
        </span>
      );
    case "INFO":
      return (
        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#e3f4eb] text-[#176b4b] font-semibold text-[11.5px]">
          INFO
        </span>
      );
    case "DEBUG":
      return (
        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#f0f4f2] text-[#68766f] font-semibold text-[11.5px]">
          DEBUG
        </span>
      );
    default:
      return (
        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#f0f4f2] text-[#68766f] font-semibold text-[11.5px]">
          {level}
        </span>
      );
  }
}

/* ── Log Detail Modal ─────────────────────────────────────────────── */
function LogDetailModal({
  log,
  onClose,
}: {
  log: ServerLogItem;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#172b25]/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="relative bg-white w-full max-w-2xl max-h-[85vh] flex flex-col rounded-[19px] z-10 border border-[#e5eee9] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#e5eee9] flex items-center justify-between bg-[#f5faf7]">
          <div className="flex items-center gap-2.5">
            <LogLevelBadge level={log.level} />
            <span className="font-mono text-[12.5px] text-[#68766f]">
              ID: {log.id}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết"
            className="p-1.5 rounded-lg text-[#68766f] hover:text-[#172b25] hover:bg-white transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 18 18" fill="none">
              <path
                d="M4 4l10 10M14 4L4 14"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-[13px]">
          <div>
            <label className="block text-[11.5px] font-semibold text-[#68766f] uppercase tracking-wider mb-1.5">
              Nội dung thông điệp
            </label>
            <p className="font-semibold text-[#172b25] bg-[#f5faf7] p-3.5 rounded-xl border border-[#dcefe4]">
              {log.message}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl border border-[#e5eee9] bg-white">
              <span className="text-[11.5px] font-medium text-[#68766f] block">
                Dịch vụ
              </span>
              <span className="font-semibold text-[#172b25] text-[13px]">
                {log.service}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-[#e5eee9] bg-white">
              <span className="text-[11.5px] font-medium text-[#68766f] block">
                Thời gian
              </span>
              <span className="font-mono text-[12px] text-[#172b25]">
                {new Date(log.timestamp).toLocaleString("vi-VN")}
              </span>
            </div>
            <div className="p-3 rounded-xl border border-[#e5eee9] bg-white">
              <span className="text-[11.5px] font-medium text-[#68766f] block">
                Mã HTTP
              </span>
              <span className="font-mono font-semibold text-[#172b25] text-[13px]">
                {log.statusCode || "—"}
              </span>
            </div>

            {log.requestId && (
              <div className="p-3 rounded-xl border border-[#e5eee9] bg-white">
                <span className="text-[11.5px] font-medium text-[#68766f] block">
                  Request ID
                </span>
                <span className="font-mono text-[12px] text-[#176b4b]">
                  {log.requestId}
                </span>
              </div>
            )}
            {log.endpoint && (
              <div className="p-3 rounded-xl border border-[#e5eee9] bg-white">
                <span className="text-[11.5px] font-medium text-[#68766f] block">
                  Endpoint API
                </span>
                <span className="font-mono text-[12px] text-[#172b25]">
                  {log.endpoint}
                </span>
              </div>
            )}
            {log.duration && (
              <div className="p-3 rounded-xl border border-[#e5eee9] bg-white">
                <span className="text-[11.5px] font-medium text-[#68766f] block">
                  Thời gian xử lý
                </span>
                <span className="font-mono text-[12px] text-[#172b25]">
                  {log.duration}
                </span>
              </div>
            )}
            {log.ip && (
              <div className="p-3 rounded-xl border border-[#e5eee9] bg-white">
                <span className="text-[11.5px] font-medium text-[#68766f] block">
                  Địa chỉ IP nguồn
                </span>
                <span className="font-mono text-[12px] text-[#68766f]">
                  {log.ip}
                </span>
              </div>
            )}
            {log.userId && (
              <div className="p-3 rounded-xl border border-[#e5eee9] bg-white">
                <span className="text-[11.5px] font-medium text-[#68766f] block">
                  User ID liên quan
                </span>
                <span className="font-mono text-[12px] text-[#172b25]">
                  {log.userId}
                </span>
              </div>
            )}
          </div>

          {log.details && (
            <div>
              <label className="block text-[11.5px] font-semibold text-[#68766f] uppercase tracking-wider mb-1.5">
                Chi tiết bổ sung
              </label>
              <div className="font-mono text-[12px] text-[#172b25] bg-[#f5faf7] p-3.5 rounded-xl border border-[#dcefe4] leading-relaxed whitespace-pre-wrap">
                {log.details}
              </div>
            </div>
          )}

          {log.stackTrace && (
            <div>
              <label className="block text-[11.5px] font-semibold text-[#C24141] uppercase tracking-wider mb-1.5">
                Stack Trace
              </label>
              <pre className="font-mono text-[11.5px] text-[#FEE2E2] bg-[#1A231F] p-3.5 rounded-xl border border-[#C24141]/30 leading-relaxed overflow-x-auto">
                {log.stackTrace}
              </pre>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#e5eee9] flex justify-end bg-white">
          <Button variant="secondary" size="sm" className="rounded-xl" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ── Main Admin Logs Component ────────────────────────────────────── */
interface AdminLogsPageProps {
  onNav: (view: string) => void;
}

export default function AdminLogsPage({ onNav }: AdminLogsPageProps) {
  const [logs, setLogs] = useState<ServerLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedLevel, setSelectedLevel] = useState<LogLevel | "ALL">("ALL");
  const [selectedService, setSelectedService] = useState<string>("ALL");
  const [selectedTimeRange, setSelectedTimeRange] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState<ServerLogItem | null>(null);

  const fetchLogs = useCallback(() => {
    setLoading(true);
    adminService
      .getLogs({ limit: 100 })
      .then((fetchedLogs) => {
        setLogs(fetchedLogs);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const services = useMemo(() => {
    const list = Array.from(new Set(logs.map((l) => l.service)));
    return ["ALL", ...list];
  }, [logs]);

  const countsByLevel = useMemo(() => {
    return {
      ALL: logs.length,
      INFO: logs.filter((l) => l.level === "INFO").length,
      WARNING: logs.filter((l) => l.level === "WARNING").length,
      ERROR: logs.filter((l) => l.level === "ERROR").length,
      DEBUG: logs.filter((l) => l.level === "DEBUG").length,
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const now = Date.now();
    return logs.filter((l) => {
      if (selectedLevel !== "ALL" && l.level !== selectedLevel) return false;
      if (selectedService !== "ALL" && l.service !== selectedService) return false;

      if (selectedTimeRange !== "ALL") {
        const logTime = new Date(l.timestamp).getTime();
        const diffHours = (now - logTime) / (3600 * 1000);
        if (selectedTimeRange === "1h" && diffHours > 1) return false;
        if (selectedTimeRange === "24h" && diffHours > 24) return false;
        if (selectedTimeRange === "7d" && diffHours > 24 * 7) return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const inMessage = l.message.toLowerCase().includes(q);
        const inReq = l.requestId ? l.requestId.toLowerCase().includes(q) : false;
        const inEndpoint = l.endpoint ? l.endpoint.toLowerCase().includes(q) : false;
        if (!inMessage && !inReq && !inEndpoint) return false;
      }

      return true;
    });
  }, [logs, selectedLevel, selectedService, selectedTimeRange, search]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredLogs.slice(start, start + PAGE_SIZE);
  }, [filteredLogs, currentPage]);

  function handleResetFilters() {
    setSearch("");
    setSelectedLevel("ALL");
    setSelectedService("ALL");
    setSelectedTimeRange("ALL");
    setPage(1);
  }

  function handleExportCSV() {
    const headers = ["Timestamp", "Level", "Service", "StatusCode", "Message", "Endpoint", "Duration"];
    const rows = filteredLogs.map((l) => [
      `"${new Date(l.timestamp).toISOString()}"`,
      `"${l.level}"`,
      `"${l.service}"`,
      `"${l.statusCode || ""}"`,
      `"${l.message.replace(/"/g, '""')}"`,
      `"${l.endpoint || ""}"`,
      `"${l.duration || ""}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `server_logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const isFilterActive =
    search !== "" ||
    selectedLevel !== "ALL" ||
    selectedService !== "ALL" ||
    selectedTimeRange !== "ALL";

  return (
    <div
      className="flex h-screen overflow-hidden font-[Inter,sans-serif] text-[#172b25]"
      style={{
        background:
          "radial-gradient(ellipse at 80% 0%, #e7f7ee 0%, #f5faf7 38%, #f4faf6 75%)",
      }}
    >
      <Sidebar userRole="admin" activeItem="logs" onNav={onNav} />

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
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-[24px] sm:text-[26px] font-bold text-[#172b25] tracking-tight leading-tight">
                  Nhật ký máy chủ
                </h1>
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#edf7f1] border border-[#d7e9de] text-[#286b50] text-[12px] font-semibold">
                  {filteredLogs.length} bản ghi
                </span>
              </div>
              <p className="text-[13.5px] text-[#75817b] mt-0.5">
                Tra cứu sự kiện hệ thống, mã HTTP và chi tiết xử lý
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  fetchLogs();
                  setPage(1);
                }}
                className="h-9 px-3.5 rounded-xl bg-white border border-[#dce6e0] hover:border-[#176b4b]/40 hover:bg-[#f4faf6] text-[#172b25] text-[13px] font-semibold transition-colors"
              >
                Làm mới
              </button>
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl bg-white border border-[#dce6e0] hover:border-[#176b4b]/40 hover:bg-[#f4faf6] text-[#172b25] text-[13px] font-semibold transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 3v12M7 10l5 5 5-5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Xuất CSV
              </button>
            </div>
          </header>

          {/* ── Filters & Controls Card ───────────────────── */}
          <section className="bg-white border border-[#e5eee9] rounded-[19px] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <svg
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#75817b]"
                  width="14"
                  height="14"
                  viewBox="0 0 15 15"
                  fill="none"
                >
                  <circle cx="6.5" cy="6.5" r="5" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M10.5 10.5l3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
                <input
                  type="text"
                  placeholder="Tìm theo thông điệp, Request ID hoặc Endpoint..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="w-full pl-9 pr-3.5 h-10 text-[13px] rounded-xl border border-[#dcefe4] bg-[#f5faf7] focus:bg-white focus:border-[#176b4b] focus:ring-1 focus:ring-[#176b4b] outline-none transition-all placeholder:text-[#75817b]/70"
                />
              </div>

              <div className="w-full sm:w-52">
                <select
                  value={selectedService}
                  onChange={(e) => {
                    setSelectedService(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-10 text-[13px] rounded-xl border border-[#dcefe4] bg-[#f5faf7] px-3.5 font-medium text-[#172b25] focus:border-[#176b4b] focus:bg-white outline-none transition-all cursor-pointer"
                >
                  <option value="ALL">Tất cả dịch vụ</option>
                  {services
                    .filter((s) => s !== "ALL")
                    .map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                </select>
              </div>

              <div className="w-full sm:w-44">
                <select
                  value={selectedTimeRange}
                  onChange={(e) => {
                    setSelectedTimeRange(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-10 text-[13px] rounded-xl border border-[#dcefe4] bg-[#f5faf7] px-3.5 font-medium text-[#172b25] focus:border-[#176b4b] focus:bg-white outline-none transition-all cursor-pointer"
                >
                  <option value="ALL">Mọi thời gian</option>
                  <option value="1h">1 giờ qua</option>
                  <option value="24h">24 giờ qua</option>
                  <option value="7d">7 ngày qua</option>
                </select>
              </div>

              {isFilterActive && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="h-10 px-3.5 rounded-xl text-[12.5px] font-semibold text-[#C24141] hover:bg-[#fff5f5] transition-colors"
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>

            {/* Level Filter Pills */}
            <div className="flex items-center gap-2 flex-wrap pt-3 border-t border-[#e5eee9]">
              <span className="text-[12px] font-semibold text-[#68766f] uppercase tracking-wider mr-1">
                Mức độ:
              </span>
              {(["ALL", "INFO", "WARNING", "ERROR", "DEBUG"] as const).map((lvl) => {
                const active = selectedLevel === lvl;
                const count = countsByLevel[lvl];
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setSelectedLevel(lvl);
                      setPage(1);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12.5px] font-medium border transition-all ${
                      active
                        ? "bg-[#176b4b] text-white border-[#176b4b] font-semibold"
                        : "bg-[#f5faf7] text-[#68766f] border-[#dcefe4] hover:bg-[#edf7f1] hover:text-[#172b25]"
                    }`}
                  >
                    <span>{lvl === "ALL" ? "Tất cả" : lvl}</span>
                    <span
                      className={`text-[11px] px-1.5 rounded-full font-mono ${
                        active ? "bg-white/25 text-white" : "bg-white text-[#68766f]"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ── Table Card ─────────────────────────────────── */}
          <section className="overflow-hidden bg-white border border-[#e5eee9] rounded-[19px]">
            {loading ? (
              <div className="p-10 text-center text-[13px] text-[#75817b]">
                Đang tải nhật ký máy chủ...
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <p className="text-[15px] font-semibold text-[#172b25]">
                  Không tìm thấy bản ghi log nào phù hợp
                </p>
                <p className="text-[13px] text-[#75817b] max-w-sm mx-auto">
                  Không có sự kiện nào khớp với từ khóa tìm kiếm hoặc các tiêu chí lọc đang chọn.
                </p>
                {isFilterActive && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleResetFilters}
                    className="mt-2 rounded-xl bg-[#176b4b] hover:bg-[#14583e]"
                  >
                    Đặt lại bộ lọc
                  </Button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="bg-[#f5faf7] border-b border-[#e5eee9] text-[#68766f] uppercase tracking-wider font-semibold text-[11.5px] whitespace-nowrap">
                      <th className="px-4 py-3">Thời gian</th>
                      <th className="px-3 py-3">Mức độ</th>
                      <th className="px-3 py-3">Dịch vụ</th>
                      <th className="px-3 py-3">Mã HTTP</th>
                      <th className="px-3 py-3">Nội dung sự kiện</th>
                      <th className="px-4 py-3 text-center">Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5eee9]">
                    {paginatedLogs.map((log) => (
                      <tr
                        key={log.id}
                        onClick={() => setSelectedLog(log)}
                        className="hover:bg-[#f6fbf8] transition-colors cursor-pointer"
                      >
                        <td className="px-4 py-3.5 font-mono text-[12px] text-[#68766f] whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleTimeString("vi-VN", {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </td>

                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <LogLevelBadge level={log.level} />
                        </td>

                        <td className="px-3 py-3.5 font-medium text-[#172b25] whitespace-nowrap">
                          {log.service}
                        </td>

                        <td className="px-3 py-3.5 font-mono text-[12.5px] whitespace-nowrap">
                          {log.statusCode ? (
                            <span
                              className={`font-semibold ${
                                log.statusCode >= 500
                                  ? "text-[#C24141]"
                                  : log.statusCode >= 400
                                  ? "text-[#B7791F]"
                                  : "text-[#176b4b]"
                              }`}
                            >
                              {log.statusCode}
                            </span>
                          ) : (
                            <span className="text-[#75817b]">—</span>
                          )}
                        </td>

                        <td className="px-3 py-3.5 max-w-[180px] xl:max-w-[300px]">
                          <p className="text-[#172b25] truncate font-medium">
                            {log.message}
                          </p>
                          {log.endpoint && (
                            <span className="font-mono text-[11.5px] text-[#75817b] block truncate mt-0.5">
                              {log.endpoint}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLog(log);
                            }}
                            className="h-8 px-3 rounded-xl bg-white border border-[#dce6e0] hover:border-[#176b4b]/40 hover:bg-[#f4faf6] text-[#176b4b] text-[12.5px] font-semibold transition-colors whitespace-nowrap"
                          >
                            Xem chi tiết
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {filteredLogs.length > 0 && (
              <div className="px-6 py-3.5 border-t border-[#e5eee9] bg-white flex flex-col sm:flex-row items-center justify-between gap-3 text-[12.5px] text-[#68766f]">
                <span>
                  Hiển thị{" "}
                  <strong className="text-[#172b25]">
                    {(currentPage - 1) * PAGE_SIZE + 1}–
                    {Math.min(currentPage * PAGE_SIZE, filteredLogs.length)}
                  </strong>{" "}
                  trên tổng <strong className="text-[#172b25]">{filteredLogs.length}</strong> bản ghi
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-8 px-3 rounded-xl border border-[#dce6e0] bg-white text-[#172b25] font-medium hover:bg-[#f4faf6] disabled:opacity-45"
                  >
                    Trước
                  </button>
                  <span className="font-semibold text-[#172b25] px-1">
                    Trang {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="h-8 px-3 rounded-xl border border-[#dce6e0] bg-white text-[#172b25] font-medium hover:bg-[#f4faf6] disabled:opacity-45"
                  >
                    Sau
                  </button>
                </div>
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

      {selectedLog && (
        <LogDetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />
      )}
    </div>
  );
}

import { useState, useEffect, useCallback } from "react";
import Sidebar, { UserRole } from "./Sidebar";
import { Badge } from "./components/common";
import { adminService } from "./services";
import { AdminSystemConfig, AdminSystemStatusResponse } from "./types/admin";

/* ── Inline form input ──────────────────────────────────── */
function ConfigInput({
  label,
  value,
  onChange,
  suffix,
  helper,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
  helper?: string;
}) {
  return (
    <div className="space-y-1.5 flex-1 min-w-[140px]">
      <label className="block text-[12px] font-semibold text-[#68766f] uppercase tracking-wider">
        {label}
      </label>
      <div className="flex items-center h-10 rounded-xl border border-[#dcefe4] overflow-hidden bg-[#f5faf7] focus-within:bg-white focus-within:border-[#176b4b] focus-within:ring-1 focus-within:ring-[#176b4b] transition-all">
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 px-3.5 py-2 text-[13.5px] font-semibold text-[#172b25] bg-transparent outline-none tabular-nums"
        />
        {suffix && (
          <span className="pr-3.5 text-[12.5px] font-medium text-[#68766f] select-none">
            {suffix}
          </span>
        )}
      </div>
      {helper && <p className="text-[12px] text-[#75817b]">{helper}</p>}
    </div>
  );
}

interface SummaryLogRow {
  ts: string;
  user: string;
  action: string;
  status: string;
  variant: "danger" | "success" | "primary";
  size: string;
  duration: string;
}

interface AdminPageProps {
  onNav: (view: string) => void;
  userRole: UserRole;
}

export default function AdminPage({ onNav, userRole }: AdminPageProps) {
  const [fullConfig, setFullConfig] = useState<AdminSystemConfig | null>(null);
  const [systemStatus, setSystemStatus] = useState<AdminSystemStatusResponse>({
    pending_jobs: 0,
    processing_jobs: 0,
    failed_jobs: 0,
    completed_jobs: 0,
    max_queue_capacity: 50,
    queue_utilization_pct: 0,
    disk_used_mb: 0,
    status: "healthy",
  });
  const [maxUploads, setMaxUploads] = useState("5");
  const [timeWindow, setTimeWindow] = useState("10");
  const [maxFileSize, setMaxFileSize] = useState("100");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [logFilter, setLogFilter] = useState("Tất cả");
  const [logRows, setLogRows] = useState<SummaryLogRow[]>([]);
  const [lastUpdated, setLastUpdated] = useState(() =>
    new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  );

  const loadData = useCallback(() => {
    adminService.getConfig().then((cfg) => {
      setFullConfig(cfg);
      setMaxUploads(String(cfg.max_uploads_per_window || 5));
      setTimeWindow(String(cfg.rate_limit_window_minutes || 10));
      setMaxFileSize(String(cfg.max_file_size_mb || 100));
    });

    adminService.getSystemStatus().then((st) => {
      setSystemStatus(st);
    });

    adminService.getLogs({ limit: 6 }).then((logs) => {
      setLastUpdated(
        new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
      setLogRows(
        logs.map((l) => ({
          ts: new Date(l.timestamp).toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
          user: l.userId || "system",
          action:
            l.message.length > 42
              ? l.message.substring(0, 42) + "..."
              : l.message,
          status:
            l.level === "ERROR"
              ? "Thất bại"
              : l.level === "INFO"
              ? "Thành công"
              : "Đang xử lý",
          variant:
            l.level === "ERROR"
              ? "danger"
              : l.level === "INFO"
              ? "success"
              : "primary",
          size:
            l.details && l.details.includes("MB")
              ? l.details.match(/\d+(\.\d+)?\s?MB/)?.[0] || "—"
              : "—",
          duration: l.duration || "—",
        }))
      );
    });
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSave() {
    setSaving(true);
    try {
      const payload: AdminSystemConfig = {
        min_eye_contact_pct: fullConfig?.min_eye_contact_pct ?? 70,
        ideal_wpm_min: fullConfig?.ideal_wpm_min ?? 130,
        ideal_wpm_max: fullConfig?.ideal_wpm_max ?? 160,
        max_filler_words_allowed: fullConfig?.max_filler_words_allowed ?? 4,
        weights: fullConfig?.weights,
        max_uploads_per_window: parseInt(maxUploads, 10) || 5,
        rate_limit_window_minutes: parseInt(timeWindow, 10) || 10,
        max_file_size_mb: parseInt(maxFileSize, 10) || 100,
      };
      const updated = await adminService.updateConfig(payload);
      setFullConfig(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      loadData();
    } catch {
      setSaved(false);
    } finally {
      setSaving(false);
    }
  }

  const filteredLogs =
    logFilter === "Tất cả"
      ? logRows
      : logRows.filter((r) => r.status === logFilter);

  return (
    <div
      className="flex h-screen overflow-hidden font-[Inter,sans-serif] text-[#172b25]"
      style={{
        background:
          "radial-gradient(ellipse at 80% 0%, #e7f7ee 0%, #f5faf7 38%, #f4faf6 75%)",
      }}
    >
      <Sidebar userRole={userRole} activeItem="config" onNav={onNav} />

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
                  Cấu hình hệ thống
                </h1>
                <Badge variant="success" withDot>
                  {systemStatus.status === "healthy" ? "Hệ thống ổn định" : systemStatus.status}
                </Badge>
              </div>
              <p className="text-[13.5px] text-[#75817b] mt-0.5">
                Giám sát hàng đợi xử lý AI và điều chỉnh giới hạn tải lên
              </p>
            </div>

            <div className="flex items-center gap-3 text-[12.5px] text-[#68766f]">
              <span className="font-mono hidden sm:inline">Cập nhật: {lastUpdated}</span>
              <button
                type="button"
                onClick={loadData}
                className="h-9 px-3.5 rounded-xl bg-white border border-[#dce6e0] hover:border-[#176b4b]/40 hover:bg-[#f4faf6] text-[#172b25] text-[13px] font-semibold transition-colors"
              >
                Làm mới
              </button>
            </div>
          </header>

          {/* ── TOP ROW: Real AI Worker Queue & Storage (Full Width) ── */}
          <section className="bg-white border border-[#e5eee9] rounded-[19px] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15.5px] font-bold text-[#172b25]">
                Hàng đợi xử lý AI &amp; Lưu trữ
              </h2>

              <Badge variant="success" withDot>
                Đang hoạt động
              </Badge>
            </div>

            {/* 4 Real Status Counters */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Tác vụ chờ", value: systemStatus.pending_jobs, tone: "bg-[#f5faf7] border-[#dcefe4] text-[#172b25]" },
                { label: "Đang xử lý", value: systemStatus.processing_jobs, tone: "bg-[#edf7f1] border-[#cdebd9] text-[#176b4b]" },
                { label: "Đã hoàn tất", value: systemStatus.completed_jobs, tone: "bg-[#f5faf7] border-[#dcefe4] text-[#176b4b]" },
                { label: "Tác vụ lỗi", value: systemStatus.failed_jobs, tone: systemStatus.failed_jobs > 0 ? "bg-[#fff5f5] border-[#f2d0d0] text-[#C24141]" : "bg-[#f5faf7] border-[#dcefe4] text-[#172b25]" },
              ].map(({ label, value, tone }) => (
                <div
                  key={label}
                  className={`rounded-2xl border px-4 py-3.5 ${tone}`}
                >
                  <p className="text-[12.5px] font-medium text-[#68766f]">{label}</p>
                  <p className="text-[22px] font-bold leading-tight mt-1 tabular-nums">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            {/* Queue Utilization Bar */}
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap justify-between gap-2 text-[12.5px] font-medium text-[#68766f]">
                <span>
                  Mức sử dụng hàng đợi · Dung lượng video đã lưu:{" "}
                  <strong className="text-[#172b25]">{systemStatus.disk_used_mb} MB</strong>
                </span>
                <span className="font-semibold text-[#172b25] tabular-nums">
                  {systemStatus.pending_jobs + systemStatus.processing_jobs} / {systemStatus.max_queue_capacity} tối đa ({systemStatus.queue_utilization_pct}%)
                </span>
              </div>
              <div className="h-2 bg-[#e8f2ec] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#1f855c] transition-all"
                  style={{ width: `${Math.min(100, systemStatus.queue_utilization_pct)}%` }}
                />
              </div>
            </div>
          </section>

          {/* ── MIDDLE: Application Upload & Rate Limit Config ── */}
          <section className="bg-white border border-[#e5eee9] rounded-[19px] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-[15.5px] font-bold text-[#172b25]">
                Cấu hình giới hạn tải lên
              </h2>

              <div className="flex items-center gap-2.5">
                {saved && <Badge variant="success">Đã lưu cấu hình</Badge>}
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="h-9 px-4 rounded-xl bg-[#176b4b] hover:bg-[#14583e] disabled:opacity-60 text-white text-[13px] font-semibold transition-colors"
                >
                  {saving ? "Đang lưu..." : "Lưu cấu hình"}
                </button>
              </div>
            </div>

            {/* Config Form Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
              <ConfigInput
                label="Tải lên tối đa / cửa sổ"
                value={maxUploads}
                onChange={setMaxUploads}
                suffix="lần"
              />
              <ConfigInput
                label="Cửa sổ thời gian"
                value={timeWindow}
                onChange={setTimeWindow}
                suffix="phút"
              />
              <ConfigInput
                label="Dung lượng tối đa"
                value={maxFileSize}
                onChange={setMaxFileSize}
                suffix="MB"
              />
            </div>
          </section>

          {/* ── BOTTOM: Activity Logs ──────────────── */}
          <section className="overflow-hidden bg-white border border-[#e5eee9] rounded-[19px]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between px-6 py-4 border-b border-[#e5eee9] gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-[15.5px] font-bold text-[#172b25]">
                  Nhật ký hoạt động gần đây
                </h2>
                <Badge variant="neutral">{logRows.length} bản ghi</Badge>
                <button
                  type="button"
                  onClick={() => onNav("logs")}
                  className="text-[12.5px] font-semibold text-[#176b4b] hover:underline hidden sm:inline-flex"
                >
                  Xem toàn bộ nhật ký máy chủ
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {["Tất cả", "Thành công", "Đang xử lý", "Thất bại"].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setLogFilter(f)}
                    className={`text-[12.5px] font-medium px-3 py-1 rounded-full border transition-all ${
                      logFilter === f
                        ? "bg-[#176b4b] text-white border-[#176b4b] font-semibold"
                        : "bg-[#f5faf7] text-[#68766f] border-[#dcefe4] hover:bg-[#edf7f1]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="bg-[#f5faf7] border-b border-[#e5eee9] text-[#68766f] uppercase tracking-wider font-semibold text-[11.5px] whitespace-nowrap">
                    <th className="px-6 py-3">Thời gian</th>
                    <th className="px-6 py-3">User ID</th>
                    <th className="px-6 py-3">Hành động</th>
                    <th className="px-6 py-3">Dung lượng</th>
                    <th className="px-6 py-3">Thời lượng</th>
                    <th className="px-6 py-3">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5eee9]">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-6 text-center text-[#75817b]">
                        Chưa có nhật ký hoạt động nào.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((row, i) => (
                      <tr key={i} className="hover:bg-[#f6fbf8] transition-colors">
                        <td className="px-6 py-3.5 font-mono text-[#68766f] whitespace-nowrap">{row.ts}</td>
                        <td className="px-6 py-3.5 font-mono text-[#172b25] whitespace-nowrap">{row.user}</td>
                        <td className="px-6 py-3.5 font-medium text-[#172b25]">{row.action}</td>
                        <td className="px-6 py-3.5 font-mono text-[#68766f] whitespace-nowrap">{row.size}</td>
                        <td className="px-6 py-3.5 font-mono text-[#68766f] whitespace-nowrap">{row.duration}</td>
                        <td className="px-6 py-3.5 whitespace-nowrap">
                          <span
                            className={`font-semibold whitespace-nowrap ${
                              row.variant === "danger" ? "text-[#C24141]" : "text-[#176b4b]"
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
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

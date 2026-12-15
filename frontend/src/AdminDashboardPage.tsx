import { useState, useEffect } from "react";
import Sidebar from "./Sidebar";
import { Badge } from "./components/common";
import {
  getAdminKPIs,
  ACTIVITY_7_DAYS,
  ACTIVITY_14_DAYS,
  getTopicDistribution,
  getRecentAdminActivities,
} from "./mocks/mockAdmin";
import { ActivityDataPoint, AdminKPIsResponse, AdminSystemStatusResponse } from "./types";
import { adminService } from "./services";
import { useAuth } from "./context/AuthContext";
import adminAnalyzeImg from "./assets/phân tích.png";

/* ── Activity Area / Line Chart (Pastel Mint) ───────────────────── */
function ActivityChart({ data }: { data: ActivityDataPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const safeData = data.length > 0 ? data : [{ label: "—", sessions: 0 }];
  const W = 700;
  const H = 200;
  const padL = 36;
  const padR = 20;
  const padT = 20;
  const padB = 30;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const rawMax = Math.max(...safeData.map((d) => d.sessions), 4);
  const maxVal = Math.max(Math.ceil(rawMax / 4) * 4, 4);
  const minVal = 0;

  const toX = (i: number) =>
    safeData.length === 1 ? padL + chartW / 2 : padL + (i / (safeData.length - 1)) * chartW;
  const toY = (v: number) =>
    padT + chartH - ((v - minVal) / (maxVal - minVal || 1)) * chartH;

  const pts = safeData.map((d, i) => ({ x: toX(i), y: toY(d.sessions) }));
  const linePath = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    linePath +
    ` L${pts[pts.length - 1].x},${padT + chartH} L${pts[0].x},${padT + chartH} Z`;

  const yTicks = [0, Math.round(maxVal * 0.25), Math.round(maxVal * 0.5), Math.round(maxVal * 0.75), maxVal];
  const uniqueTicks = Array.from(new Set(yTicks));

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        style={{ height: 215, userSelect: "none" }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="adminMintAreaGrad" x1="0%" y1="0%" x2="0%" y2="1">
            <stop offset="0%" stopColor="#21865d" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#21865d" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Y Gridlines */}
        {uniqueTicks.map((v) => {
          const y = toY(v);
          return (
            <g key={v}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                stroke="#e9f2ed"
                strokeWidth="1"
              />
              <text
                x={padL - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="11.5"
                fill="#75817b"
                fontFamily="Inter, sans-serif"
                fontWeight="500"
              >
                {v}
              </text>
            </g>
          );
        })}

        {/* Area fill */}
        <path d={areaPath} fill="url(#adminMintAreaGrad)" />

        {/* Trend line */}
        <path
          d={linePath}
          fill="none"
          stroke="#1f855c"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* X ticks and markers */}
        {safeData.map((d, i) => {
          const x = toX(i);
          const active = hoverIdx === i;
          return (
            <g key={i}>
              {active && (
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={padT + chartH}
                  stroke="#1f855c"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.55"
                />
              )}
              {active && (
                <circle cx={x} cy={pts[i].y} r={9} fill="#1f855c" opacity="0.16" />
              )}
              <circle
                cx={x}
                cy={pts[i].y}
                r={active ? 5.5 : 4}
                fill={active ? "#1f855c" : "white"}
                stroke="#1f855c"
                strokeWidth="2.2"
                style={{ cursor: "pointer", transition: "r 0.15s" }}
                onMouseEnter={() => setHoverIdx(i)}
              />
              <text
                x={x}
                y={H - 6}
                textAnchor="middle"
                fontSize="11"
                fill={active ? "#172b25" : "#75817b"}
                fontWeight={active ? "600" : "500"}
                fontFamily="Inter, sans-serif"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Tooltip */}
      {hoverIdx !== null && safeData[hoverIdx] && (
        <div
          className="absolute top-1 bg-[#176b4b] text-white text-[11.5px] leading-snug px-3 py-1.5 rounded-xl pointer-events-none shadow-sm -translate-x-1/2"
          style={{
            left: `${(toX(hoverIdx) / W) * 100}%`,
          }}
        >
          <div className="font-semibold text-[#d3f3e2]">{safeData[hoverIdx].label}</div>
          <div className="font-bold">{safeData[hoverIdx].sessions} phiên</div>
        </div>
      )}
    </div>
  );
}

/* ── Main Admin Dashboard Component ─────────────────────────────── */
interface AdminDashboardPageProps {
  onNav: (view: string) => void;
}

export default function AdminDashboardPage({ onNav }: AdminDashboardPageProps) {
  const { currentUser } = useAuth();
  const [timeRange, setTimeRange] = useState<7 | 14>(7);
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<AdminKPIsResponse>(() => ({
    ...getAdminKPIs(),
    activity_chart_7d: ACTIVITY_7_DAYS,
    activity_chart_14d: ACTIVITY_14_DAYS,
    topic_distribution: getTopicDistribution(),
    recent_activities: getRecentAdminActivities(),
  }));
  const [systemStatus, setSystemStatus] = useState<AdminSystemStatusResponse | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([adminService.getKPIs(), adminService.getSystemStatus()]).then(
      ([kpiRes, statusRes]) => {
        if (!mounted) return;
        setKpis(kpiRes);
        setSystemStatus(statusRes);
        setLoading(false);
      }
    );
    return () => {
      mounted = false;
    };
  }, []);

  const activityData =
    timeRange === 7
      ? kpis.activity_chart_7d || ACTIVITY_7_DAYS
      : kpis.activity_chart_14d || ACTIVITY_14_DAYS;
  const topics = kpis.topic_distribution || getTopicDistribution();
  const recentActivities = kpis.recent_activities || getRecentAdminActivities();

  const totalSessionsInRange = activityData.reduce(
    (acc, cur) => acc + cur.sessions,
    0
  );

  const adminName = currentUser?.name?.split(" ").pop() || "Quản trị viên";

  const kpiCards = [
    {
      label: "Tổng số sinh viên",
      value: loading ? "—" : String(kpis.totalStudents),
      sub: `${kpis.activeStudents} tài khoản đang hoạt động`,
      iconBg: "bg-[#dff4e8] text-[#1f855c]",
      deco: "wave" as const,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path
            d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2" />
          <path
            d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
    {
      label: "Tổng số phiên",
      value: loading ? "—" : String(kpis.totalSessions),
      sub: "Đã phân tích qua AI",
      iconBg: "bg-[#e3f5ec] text-[#176b4b]",
      deco: "bars" as const,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <rect x="4" y="12" width="3.5" height="8" rx="1" fill="currentColor" />
          <rect x="10.25" y="7" width="3.5" height="13" rx="1" fill="currentColor" />
          <rect x="16.5" y="3" width="3.5" height="17" rx="1" fill="currentColor" />
        </svg>
      ),
    },
    {
      label: "Điểm trung bình",
      value: loading ? "—" : `${kpis.avgScore}/100`,
      sub: "Chất lượng bài nói chung",
      iconBg: "bg-[#fef2d6] text-[#d98b16]",
      deco: "clock" as const,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"
            fill="currentColor"
          />
        </svg>
      ),
    },
    {
      label: "Tỷ lệ hoàn thành AI",
      value: loading ? "—" : `${kpis.completionRate}%`,
      sub: "Phiên xử lý thành công",
      iconBg: "bg-[#dff4e8] text-[#1f855c]",
      deco: "arrow" as const,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path
            d="M22 11.08V12a10 10 0 1 1-5.93-9.14"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M22 4L12 14.01l-3-3"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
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
      <Sidebar userRole="admin" activeItem="dashboard" onNav={onNav} />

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
          {/* Top Greeting & Quick Actions */}
          <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src={adminAnalyzeImg}
                alt="Minh họa quản trị"
                className="w-20 sm:w-24 h-auto object-contain mix-blend-multiply select-none flex-shrink-0"
              />
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-[24px] sm:text-[26px] font-bold text-[#172b25] tracking-tight leading-tight">
                    Chào {adminName}!
                  </h1>
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#edf7f1] border border-[#d7e9de] text-[#286b50] text-[12px] font-semibold">
                    Quản trị viên · Kỳ 2026
                  </span>
                </div>
                <p className="text-[13.5px] text-[#68766f] mt-1">
                  Theo dõi tổng quan phiên luyện tập, hàng đợi AI và tài khoản sinh viên
                </p>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => onNav("users")}
                className="h-10 px-4 rounded-xl bg-white border border-[#dce6e0] hover:border-[#176b4b]/40 hover:bg-[#f4faf6] text-[#172b25] text-[13px] font-semibold transition-colors whitespace-nowrap"
              >
                Quản lý người dùng
              </button>
              <button
                type="button"
                onClick={() => onNav("config")}
                className="h-10 px-4 rounded-xl bg-[#176b4b] hover:bg-[#14583e] text-white text-[13px] font-semibold transition-colors whitespace-nowrap"
              >
                Cấu hình hệ thống
              </button>
            </div>
          </header>

          {/* KPI Cards (4 Compact Cards) */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {kpiCards.map(({ label, value, sub, iconBg, deco, icon }) => (
              <div
                key={label}
                className="relative overflow-hidden bg-white border border-[#e5eee9] rounded-[19px] px-5 py-4 flex items-center gap-4"
              >
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${iconBg}`}
                >
                  {icon}
                </div>
                <div className="min-w-0 relative z-10">
                  <p className="text-[12.5px] font-medium text-[#68766f] truncate">{label}</p>
                  <p className="text-[22px] font-bold text-[#172b25] tracking-tight leading-tight mt-0.5 tabular-nums">
                    {value}
                  </p>
                  <p className="text-[12px] text-[#75817b] mt-0.5 truncate">{sub}</p>
                </div>

                {/* Subtle corner watermark */}
                <div className="pointer-events-none absolute right-0 bottom-0 opacity-90">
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

          {/* ── Activity Chart Card ────────────────────────── */}
          <section className="bg-white border border-[#e5eee9] rounded-[19px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-[15.5px] font-bold text-[#172b25]">
                  Tần suất phiên luyện tập theo thời gian
                </h2>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-[12.5px] text-[#68766f] hidden sm:inline">
                  Tổng: <strong className="text-[#172b25]">{totalSessionsInRange} phiên</strong>
                </span>
                <div className="inline-flex rounded-xl border border-[#dcefe4] p-0.5 bg-[#f5faf7]">
                  <button
                    type="button"
                    onClick={() => setTimeRange(7)}
                    className={`px-3 py-1 rounded-lg text-[12.5px] font-medium transition-all ${
                      timeRange === 7
                        ? "bg-[#176b4b] text-white font-semibold"
                        : "text-[#68766f] hover:text-[#172b25]"
                    }`}
                  >
                    7 ngày
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimeRange(14)}
                    className={`px-3 py-1 rounded-lg text-[12.5px] font-medium transition-all ${
                      timeRange === 14
                        ? "bg-[#176b4b] text-white font-semibold"
                        : "text-[#68766f] hover:text-[#172b25]"
                    }`}
                  >
                    14 ngày
                  </button>
                </div>
              </div>
            </div>

            <ActivityChart data={activityData} />
          </section>

          {/* ── Topics & Live System Status Row (2 Columns) ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Topic Distribution */}
            <section className="bg-white border border-[#e5eee9] rounded-[19px] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[15.5px] font-bold text-[#172b25]">
                  Phân bố theo ngữ cảnh bài nói
                </h2>
                <Badge variant="neutral">Toàn thời gian</Badge>
              </div>

              <div className="space-y-3.5 pt-1">
                {topics.map((t) => (
                  <div key={t.context} className="space-y-1.5">
                    <div className="flex justify-between text-[13px]">
                      <span className="font-medium text-[#172b25]">
                        {t.context}
                      </span>
                      <span className="text-[#68766f] font-semibold tabular-nums">
                        {t.count} phiên ({t.percentage}%)
                      </span>
                    </div>
                    <div className="h-2 bg-[#e8f2ec] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1f855c] transition-all"
                        style={{ width: `${t.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Live Queue & Storage Status (Real API: /admin/system-status) */}
            <section className="bg-white border border-[#e5eee9] rounded-[19px] p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-[15.5px] font-bold text-[#172b25]">
                    Tình trạng hàng đợi &amp; Lưu trữ
                  </h2>
                  <Badge variant="success" withDot>
                    {systemStatus?.status === "healthy" ? "Hoạt động bình thường" : "Đang kiểm tra"}
                  </Badge>
                </div>

                <div className="divide-y divide-[#e5eee9] pt-2 text-[13px]">
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-[#68766f]">Tác vụ đang chờ / xử lý</span>
                    <span className="font-semibold text-[#172b25] tabular-nums">
                      {systemStatus ? `${systemStatus.pending_jobs} chờ · ${systemStatus.processing_jobs} đang xử lý` : "—"}
                    </span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-[#68766f]">Kết quả xử lý AI</span>
                    <span className="font-semibold text-[#176b4b] tabular-nums">
                      {systemStatus
                        ? `${systemStatus.completed_jobs} hoàn tất · ${systemStatus.failed_jobs} lỗi`
                        : "—"}
                    </span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-[#68766f]">Mức sử dụng hàng đợi</span>
                    <span className="font-semibold text-[#172b25] tabular-nums">
                      {systemStatus
                        ? `${systemStatus.queue_utilization_pct}% (${
                            systemStatus.pending_jobs + systemStatus.processing_jobs
                          }/${systemStatus.max_queue_capacity})`
                        : "—"}
                    </span>
                  </div>
                  <div className="py-2.5 flex items-center justify-between">
                    <span className="text-[#68766f]">Dung lượng lưu trữ video</span>
                    <span className="font-semibold text-[#172b25] tabular-nums">
                      {systemStatus ? `${systemStatus.disk_used_mb} MB` : "—"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#e5eee9]">
                <button
                  type="button"
                  onClick={() => onNav("config")}
                  className="w-full h-9 rounded-xl bg-[#f5faf7] hover:bg-[#edf7f1] border border-[#dcefe4] text-[#176b4b] text-[13px] font-semibold transition-colors"
                >
                  Mở cấu hình hệ thống chi tiết
                </button>
              </div>
            </section>
          </div>

          {/* ── Recent Practice Activity Table ────────────── */}
          <section className="overflow-hidden bg-white border border-[#e5eee9] rounded-[19px]">
            <div className="px-6 py-4 border-b border-[#e5eee9] flex items-center justify-between">
              <h2 className="text-[15.5px] font-bold text-[#172b25]">
                Hoạt động luyện tập gần đây
              </h2>
              <button
                type="button"
                onClick={() => onNav("users")}
                className="text-[13px] font-semibold text-[#176b4b] hover:underline"
              >
                Xem danh sách người dùng
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="bg-[#f5faf7] border-b border-[#e5eee9] text-[#68766f] uppercase tracking-wider font-semibold text-[11.5px] whitespace-nowrap">
                    <th className="px-6 py-3">Sinh viên</th>
                    <th className="px-6 py-3">Bài thuyết trình</th>
                    <th className="px-6 py-3">Ngữ cảnh</th>
                    <th className="px-6 py-3">Thời lượng</th>
                    <th className="px-6 py-3">Điểm</th>
                    <th className="px-6 py-3">Ngày ghi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5eee9]">
                  {recentActivities.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-6 text-center text-[#75817b]">
                        Chưa có hoạt động luyện tập nào.
                      </td>
                    </tr>
                  ) : (
                    recentActivities.map((act) => (
                      <tr
                        key={act.id}
                        className="hover:bg-[#f6fbf8] transition-colors"
                      >
                        <td className="px-6 py-3.5 font-semibold text-[#172b25] whitespace-nowrap">
                          {act.userName}
                        </td>
                        <td className="px-6 py-3.5 text-[#172b25]">{act.title}</td>
                        <td className="px-6 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#e3f4eb] text-[#1f7a53] text-[12px] font-semibold whitespace-nowrap">
                            {act.context}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 font-mono text-[#68766f] tabular-nums whitespace-nowrap">
                          {act.duration}
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap">
                          <span className="font-bold text-[#176b4b] bg-[#dff3e8] px-2.5 py-0.5 rounded-lg text-[12.5px] tabular-nums whitespace-nowrap">
                            {act.score}/100
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-[#68766f] text-[12.5px] whitespace-nowrap">
                          {act.date}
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

import { useState, useEffect } from "react";
import Sidebar, { UserRole } from "./Sidebar";
import { CHART_DATA, getStoredSessions } from "./mocks/mockHistory";
import { Button, Badge } from "./components/common";
import { presentationService, DashboardStatsResponse, PresentationHistoryItem, WeeklyTrendItem } from "./services";
import { useAuth } from "./context/AuthContext";
import studentWelcomeImg from "./assets/student-welcome.png";

/* ── Student Illustration (Cropped from Mockup) ─────────────────── */
function StudentIllustration() {
  return (
    <div
      className="relative w-[122px] h-[98px] flex-shrink-0 hidden sm:flex items-end justify-center select-none"
      aria-hidden="true"
    >
      <img
        src={studentWelcomeImg}
        alt="Sinh viên AI Coach"
        className="w-[122px] h-[98px] object-contain mix-blend-multiply"
      />
    </div>
  );
}

/* ── Pastel Trend Line Chart ────────────────────────────────────── */
interface TrendPoint {
  label: string;
  score: number;
  sessions?: number;
  topSkill?: string;
}

function LineChart({
  data = CHART_DATA,
  hoverIdx,
  setHoverIdx,
}: {
  data?: TrendPoint[];
  hoverIdx: number | null;
  setHoverIdx: (i: number | null) => void;
}) {
  const chartData = data && data.length > 0 ? data : CHART_DATA;
  const W = 760,
    H = 210;
  const padL = 38,
    padR = 26,
    padT = 44,
    padB = 30;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;

  const minScore = 0,
    maxScore = 100;
  const toX = (i: number) =>
    chartData.length === 1
      ? padL + chartW / 2
      : padL + (i / (chartData.length - 1)) * chartW;
  const toY = (v: number) =>
    padT + chartH - ((Math.min(Math.max(v, minScore), maxScore) - minScore) / (maxScore - minScore)) * chartH;

  const pts = chartData.map((d, i) => ({ x: toX(i), y: toY(d.score) }));
  const linePath = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath =
    linePath +
    ` L${pts[pts.length - 1].x.toFixed(1)},${(padT + chartH).toFixed(1)} L${pts[0].x.toFixed(1)},${(padT + chartH).toFixed(1)} Z`;

  const yTicks = [0, 25, 50, 75, 100];
  const activeIndex = hoverIdx !== null ? hoverIdx : chartData.length - 1;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      style={{ height: 215, userSelect: "none" }}
      onMouseLeave={() => setHoverIdx(null)}
    >
      <defs>
        <linearGradient id="pastelAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#21865d" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#21865d" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {/* Y-axis gridlines */}
      {yTicks.map((v) => {
        const y = toY(v);
        return (
          <g key={v}>
            <line
              x1={padL}
              y1={y}
              x2={W - padR}
              y2={y}
              stroke="#e5eee9"
              strokeWidth="1"
              strokeDasharray={v === 0 ? undefined : "4 4"}
            />
            <text
              x={padL - 8}
              y={y + 3.5}
              textAnchor="end"
              fontSize="11"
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
      <path d={areaPath} fill="url(#pastelAreaGrad)" />

      {/* Main trend line */}
      <path
        d={linePath}
        fill="none"
        stroke="#176b4b"
        strokeWidth="2.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* X-axis labels + interactive markers */}
      {chartData.map((d, i) => {
        const x = pts[i].x;
        const y = pts[i].y;
        const active = activeIndex === i;
        const tooltipW = 76;
        const tooltipH = 34;
        const tooltipX = Math.min(Math.max(x - tooltipW / 2, padL), W - padR - tooltipW);
        const tooltipY = Math.max(2, y - tooltipH - 12);

        return (
          <g
            key={i}
            style={{ cursor: "pointer" }}
            onMouseEnter={() => setHoverIdx(i)}
          >
            {/* Invisible wider hit target for smooth hover */}
            <rect
              x={x - 24}
              y={padT}
              width={48}
              height={chartH + 20}
              fill="transparent"
            />

            {active && (
              <>
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={padT + chartH}
                  stroke="#21865d"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  opacity="0.5"
                />
                <circle
                  cx={x}
                  cy={y}
                  r={11}
                  fill="#21865d"
                  fillOpacity="0.16"
                />
              </>
            )}

            <circle
              cx={x}
              cy={y}
              r={active ? 5.8 : 4.2}
              fill={active ? "#ffffff" : "#ffffff"}
              stroke="#176b4b"
              strokeWidth={active ? "2.8" : "2.2"}
              style={{ transition: "all 0.15s ease" }}
            />

            {active && (
              <g>
                <rect
                  x={tooltipX}
                  y={tooltipY}
                  width={tooltipW}
                  height={tooltipH}
                  rx={8}
                  fill="#176b4b"
                />
                <polygon
                  points={`${x - 5},${tooltipY + tooltipH} ${x + 5},${tooltipY + tooltipH} ${x},${tooltipY + tooltipH + 5}`}
                  fill="#176b4b"
                />
                <text
                  x={tooltipX + tooltipW / 2}
                  y={tooltipY + 13}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#cdebd9"
                  fontWeight="500"
                  fontFamily="Inter, sans-serif"
                >
                  {d.label}
                </text>
                <text
                  x={tooltipX + tooltipW / 2}
                  y={tooltipY + 26.5}
                  textAnchor="middle"
                  fontSize="12"
                  fill="#ffffff"
                  fontWeight="700"
                  fontFamily="Inter, sans-serif"
                >
                  {d.score} điểm
                </text>
              </g>
            )}

            <text
              x={x}
              y={H - 8}
              textAnchor="middle"
              fontSize="11.5"
              fill={active ? "#172b25" : "#75817b"}
              fontWeight={active ? "700" : "500"}
              fontFamily="Inter, sans-serif"
            >
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ── Main Dashboard Component ───────────────────────────────────── */
interface DashboardPageProps {
  onNav: (view: string) => void;
  onViewReport: (id: string | number) => void;
  userRole: UserRole;
}

export default function DashboardPage({
  onNav,
  onViewReport,
  userRole,
}: DashboardPageProps) {
  const { currentUser } = useAuth();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [historyItems, setHistoryItems] = useState<PresentationHistoryItem[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isSubscribed = true;
    Promise.all([
      presentationService.getDashboardStats(),
      presentationService.getHistory().catch(() => null),
    ])
      .then(([data, hist]) => {
        if (!isSubscribed) return;
        setStats(data);
        if (hist) setHistoryItems(hist);
        setLoading(false);
      })
      .catch((err) => {
        console.warn("[DashboardPage] Không thể lấy stats từ API, sử dụng mock fallback:", err);
        setLoading(false);
      });

    return () => {
      isSubscribed = false;
    };
  }, []);

  const mockSessions = getStoredSessions();
  const totalSessions = stats ? stats.total_sessions : mockSessions.length;
  const avgScore = stats
    ? Math.round(stats.average_score)
    : mockSessions.length > 0
    ? Math.round(mockSessions.reduce((a, s) => a + s.score, 0) / mockSessions.length)
    : 0;

  const totalMins = stats
    ? stats.total_practice_minutes
    : mockSessions.reduce((a, s) => {
        const [m, sec] = s.duration.split(":").map(Number);
        return a + (m || 0) + (sec || 0) / 60;
      }, 0);

  const improvement = stats
    ? stats.improvement
    : mockSessions.length >= 2
    ? mockSessions[0].score - mockSessions[mockSessions.length - 1].score
    : 0;

  const weeklyTrends: WeeklyTrendItem[] = (() => {
    if (historyItems) {
      const completed = historyItems.filter(
        (h) => h.status === "COMPLETED" && typeof h.total_score === "number"
      );
      const nowMs = Date.now();
      const weekMs = 7 * 24 * 60 * 60 * 1000;
      return [0, 1, 2, 3].map((idx) => {
        const endMs = nowMs - (3 - idx) * weekMs;
        const startMs = endMs - weekMs;
        const inWeek = completed.filter((h) => {
          const t = new Date(h.created_at).getTime();
          return !Number.isNaN(t) && t >= startMs && (idx === 3 ? t <= endMs + 60000 : t < endMs);
        });
        const avg =
          inWeek.length > 0
            ? Math.round(inWeek.reduce((acc, s) => acc + (s.total_score || 0), 0) / inWeek.length)
            : 0;
        const avgEye =
          inWeek.length > 0
            ? inWeek.reduce((acc, s) => acc + (s.eye_contact_score || 0), 0) / inWeek.length
            : 0;
        return {
          label: `Tuần ${idx + 1}`,
          score: avg,
          sessions: inWeek.length,
          topSkill:
            inWeek.length === 0
              ? "Chưa có phiên"
              : avgEye >= 70
              ? "Giao tiếp mắt"
              : stats?.top_skill || "Tốc độ nói",
        };
      });
    }
    return stats ? stats.weekly_trends || [] : CHART_DATA;
  })();

  const recentSessions = stats
    ? (stats.recent_sessions || []).map((r) => {
        const scenarioMap: Record<string, string> = {
          ACADEMIC: "Bảo vệ đồ án",
          PITCHING: "Gọi vốn (Pitching)",
          INTERVIEW: "Hùng biện",
        };
        const histMatch = historyItems?.find((h) => h.id === r.id);
        const roundedScore =
          histMatch && typeof histMatch.total_score === "number"
            ? Math.round(histMatch.total_score)
            : r.score;
        return {
          id: r.id,
          title: r.title,
          context: (r.scenario && scenarioMap[r.scenario]) || "Bảo vệ đồ án",
          date: r.date,
          duration: r.duration || "00:00",
          score: roundedScore,
          eyeContact: r.eye_contact,
          wpm: r.wpm,
          trend: null as number | null,
        };
      })
    : mockSessions.slice(0, 3);

  const shortName = currentUser?.name?.trim().split(/\s+/).pop() || "bạn";

  const kpiCards = [
    {
      label: "Tổng số phiên",
      value: String(totalSessions),
      sub: "Đã hoàn thành",
      tone: "mint" as const,
      deco: "wave" as const,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
          <path d="M8 5.5v13l10.5-6.5L8 5.5z" />
        </svg>
      ),
    },
    {
      label: "Điểm trung bình",
      value: `${avgScore}/100`,
      sub: "Trên tất cả phiên",
      tone: "amber" as const,
      deco: "bars" as const,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
      label: "Thời gian luyện",
      value: `${Math.round(totalMins)} phút`,
      sub: "Tổng thời lượng video",
      tone: "mint" as const,
      deco: "clock" as const,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      ),
    },
    {
      label: "Mức cải thiện",
      value: `${improvement >= 0 ? "+" : ""}${improvement} điểm`,
      sub: "Kể từ phiên đầu tiên",
      tone: "mint" as const,
      deco: "arrow" as const,
      highlight: true,
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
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
      <Sidebar userRole={userRole} activeItem="dashboard" onNav={onNav} />

      {/* ── MAIN CONTENT ──────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto relative">
        {/* Soft decorative top-right pastel wave & sparkles */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 w-[520px] h-[190px] overflow-hidden opacity-75"
        >
          <svg viewBox="0 0 520 190" className="w-full h-full" preserveAspectRatio="none">
            <path
              d="M120,0 C200,75 340,35 520,115 L520,0 Z"
              fill="#dff3e8"
              opacity="0.7"
            />
            <path
              d="M240,0 C310,60 410,45 520,85 L520,0 Z"
              fill="#d3efe0"
              opacity="0.55"
            />
          </svg>
          <span className="absolute top-6 right-[320px] text-[#7bc9a5] text-[18px] opacity-65">✦</span>
          <span className="absolute top-12 right-[290px] text-[#7bc9a5] text-[12px] opacity-55">✦</span>
        </div>

        <div className="relative z-10 max-w-[1600px] w-full mx-auto px-5 sm:px-8 pt-4 pb-6 space-y-4">
          {/* ── Top Welcome + 4 KPI Cards Group ────────────── */}
          <div className="space-y-3">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <StudentIllustration />
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h1 className="text-[24px] sm:text-[27px] font-bold tracking-tight text-[#172b25] leading-tight">
                      Chào {shortName}! <span className="inline-block">👋</span>
                    </h1>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#edf7f1] border border-[#d7e9de] text-[#286b50] text-[12px] font-semibold">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                        <path d="M6 12v5c3 3 9 3 12 0v-5" />
                      </svg>
                      Kỳ học 2026
                    </span>
                  </div>
                  <p className="text-[13.5px] text-[#75817b]">
                    Mỗi lần luyện tập là một bước tiến gần hơn đến sự tự tin.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 flex-shrink-0">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => onNav("upload")}
                  className="rounded-xl px-4 py-2.5 text-[13px] font-semibold bg-[#176b4b] hover:bg-[#14583e] border-[#176b4b]"
                  leftIcon={
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M7 16a4 4 0 0 1-.88-7.903A5 5 0 1 1 15.9 6L16 6a5 5 0 0 1 1 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  }
                >
                  Tải video lên
                </Button>
              </div>
            </header>

            {/* ── 4 Pastel Stat Cards (KPIs) ─────────────────── */}
            <section
              aria-label="Tổng quan"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
            >
              {kpiCards.map(({ label, value, sub, tone, deco, highlight, icon }) => (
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
                      {loading && !stats ? "..." : value}
                    </p>
                    <p className="text-[11.5px] font-medium text-[#20865b]">{sub}</p>
                  </div>

                  {/* Custom corner watermark decoration matching mockup */}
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
          </div>

          {/* ── Growth Chart Panel ─────────────────────────── */}
          <section className="bg-white border border-[#e5eee9] rounded-[19px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#e4f6ed] text-[#176b4b] flex items-center justify-center">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 17l6-6 4 4 8-8" />
                    <path d="M14 7h7v7" />
                  </svg>
                </span>
                <h2 className="text-[16px] font-bold text-[#172b25] tracking-tight">
                  Xu hướng điểm số theo tuần
                </h2>
              </div>

              <Badge
                variant={
                  improvement > 0
                    ? "success"
                    : improvement < 0
                    ? "warning"
                    : "neutral"
                }
              >
                {improvement > 0
                  ? `+${improvement} điểm trong ${weeklyTrends.length || 4} tuần`
                  : improvement < 0
                  ? `${improvement} điểm trong ${weeklyTrends.length || 4} tuần`
                  : `Ổn định (${weeklyTrends.length || 4} tuần)`}
              </Badge>
            </div>

            <LineChart data={weeklyTrends} hoverIdx={hoverIdx} setHoverIdx={setHoverIdx} />

            {/* Week Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#e5eee9]">
              {weeklyTrends.map((d, i) => {
                const isActive = hoverIdx === i;
                return (
                  <div
                    key={i}
                    className={`rounded-2xl p-3.5 transition-colors cursor-pointer border ${
                      isActive
                        ? "bg-[#e9f4ed] border-[#b7dfca]"
                        : "bg-[#f5faf7] border-[#e5eee9] hover:bg-[#edf7f1]"
                    }`}
                    onMouseEnter={() => setHoverIdx(i)}
                    onMouseLeave={() => setHoverIdx(null)}
                  >
                    <p className="text-[12px] font-medium text-[#75817b]">{d.label}</p>
                    <p className="text-[16.5px] font-bold text-[#172b25] mt-0.5">
                      {d.score} điểm
                    </p>
                    <p className="text-[11.5px] text-[#75817b] mt-0.5 truncate">
                      {d.sessions} phiên · {d.topSkill}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ── Recent Sessions Panel ──────────────────────── */}
          <section className="bg-white border border-[#e5eee9] rounded-[19px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#e4f6ed] text-[#176b4b] flex items-center justify-center">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                </span>
                <h2 className="text-[16px] font-bold text-[#172b25] tracking-tight">
                  Phiên luyện tập gần đây
                </h2>
              </div>

              <button
                type="button"
                onClick={() => onNav("history")}
                className="text-[13px] font-semibold text-[#20744f] hover:text-[#176b4b] transition-colors inline-flex items-center gap-1"
              >
                Xem toàn bộ lịch sử →
              </button>
            </div>

            {recentSessions.length === 0 ? (
              <div className="rounded-2xl bg-[#f5faf7] border border-[#e5eee9] p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-[#e0f5e9] text-[#176b4b] flex items-center justify-center mx-auto text-xl">
                  🎙️
                </div>
                <div className="space-y-1">
                  <p className="text-[14px] font-semibold text-[#172b25]">
                    Bạn chưa có phiên luyện tập nào
                  </p>
                  <p className="text-[12px] text-[#75817b] max-w-sm mx-auto">
                    Hãy tải video thuyết trình lên để AI phân tích giao tiếp mắt, tốc độ nói, bản ghi lời nói và cử chỉ.
                  </p>
                </div>
                <div className="pt-2">
                  <Button variant="primary" size="sm" onClick={() => onNav("upload")}>
                    Tải video lên ngay
                  </Button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[#f0f3f1]">
                {recentSessions.map((s) => (
                  <div
                    key={s.id}
                    className="py-3.5 first:pt-1 last:pb-1 flex items-center gap-3 sm:gap-4"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-[#279568] flex-shrink-0" />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-[14px] font-semibold text-[#172b25] truncate">
                          {s.title}
                        </p>
                        <Badge variant="neutral">{s.context}</Badge>
                      </div>
                      <div className="flex items-center gap-2 text-[12px] text-[#75817b] mt-1 flex-wrap">
                        <span>{s.date}</span>
                        <span>·</span>
                        <span className="font-mono">{s.duration}</span>
                        {s.trend !== null && s.trend !== 0 && (
                          <>
                            <span>·</span>
                            <span className="text-[#20865b] font-semibold">
                              +{s.trend} điểm so với trước
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <span className="px-3 py-1 rounded-full bg-[#e8f7ed] text-[#218052] text-[12.5px] font-bold flex-shrink-0">
                      {s.score} điểm
                    </span>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onViewReport(s.id)}
                      className="rounded-xl border-[#dfe9e3] text-[#172b25] hover:border-[#21865d] flex-shrink-0"
                    >
                      Xem báo cáo
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Soft bottom rolling pastel hills */}
        <div
          aria-hidden="true"
          className="pointer-events-none mt-auto w-full h-16 overflow-hidden opacity-70"
        >
          <svg viewBox="0 0 1440 64" className="w-full h-full" preserveAspectRatio="none">
            <path
              d="M0,44 C260,12 520,56 820,30 C1080,8 1280,44 1440,22 L1440,64 L0,64 Z"
              fill="#e4f5eb"
            />
          </svg>
        </div>
      </main>
    </div>
  );
}

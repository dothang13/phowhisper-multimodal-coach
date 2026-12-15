import { useState } from "react";
import { BrandLogo } from "../components/common";

function ArrowRight() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
      <path
        d="M5 12h14M12 5l7 7-7 7"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ProgressBar({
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
  const pct = Math.round((value / max) * 100);
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between items-center text-[12.5px]">
        <span className="font-medium text-[#4f5f57]">{label}</span>
        <span className="font-bold text-[#172b25] tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <div className="h-2 bg-[#e5f1ea] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full bg-[#1f855c] transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/* ── Custom Pastel Laptop + Floating Stickers Illustration ──────── */
function HeroLaptopIllustration() {
  return (
    <div className="relative hidden lg:block w-[240px] xl:w-[280px] flex-shrink-0 select-none pointer-events-none mt-4">
      {/* Soft pastel circle halo watermark behind laptop */}
      <div
        aria-hidden="true"
        className="absolute inset-x-3 top-3 bottom-3 rounded-full bg-[#ccebd9]/65 blur-xl"
      />

      {/* Floating Mic Sticker (Top Left) */}
      <div className="relative z-20">
        <div className="absolute -top-9 left-5 w-11 h-11 rounded-2xl bg-white/95 border border-[#ccebd9] flex items-center justify-center text-[#176b4b] -rotate-6">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"
              fill="#1f855c"
            />
            <path
              d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3M8 22h8"
              stroke="#176b4b"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Floating Chart Sticker (Top Right) */}
        <div className="absolute -top-5 right-8 w-12 h-12 rounded-2xl bg-white/95 border border-[#ccebd9] flex items-center justify-center text-[#1f855c] rotate-3">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <rect x="4" y="12" width="3.8" height="8" rx="1.3" fill="#46a87d" />
            <rect x="10.1" y="7" width="3.8" height="13" rx="1.3" fill="#1f855c" />
            <rect x="16.2" y="3" width="3.8" height="17" rx="1.3" fill="#176b4b" />
          </svg>
        </div>

        {/* Floating Chat Bubble Sticker (Kept inside laptop bounds so it never overlaps right card) */}
        <div className="absolute top-11 right-1 px-3 py-2 rounded-2xl bg-white/95 border border-[#ccebd9] flex items-center gap-1.5 rotate-3">
          <span className="w-1.5 h-1.5 rounded-full bg-[#1f855c]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#1f855c]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#1f855c]" />
        </div>

        {/* Sparkle Stickers */}
        <span className="absolute -top-11 left-24 text-[#5ec196] text-[15px]">✦</span>
        <span className="absolute -top-2 left-20 text-[#7bc9a5] text-[10px]">✦</span>
        <span className="absolute top-4 right-3 text-[#7bc9a5] text-[11px]">✦</span>
      </div>

      {/* Laptop SVG */}
      <svg viewBox="0 0 280 215" className="relative z-10 w-full h-auto" fill="none">
        {/* Soft shadow ellipse */}
        <ellipse cx="145" cy="196" rx="115" ry="12" fill="#d7efe2" opacity="0.8" />

        {/* Small Potted Plant on left */}
        <path d="M24 144c-8-10-4-24 6-26 6 8 4 20-6 26z" fill="#2c8f66" />
        <path d="M29 144c0-14 10-24 18-20 2 10-6 20-18 20z" fill="#4cb386" />
        <path d="M18 144h22l-3 24H21l-3-24z" fill="#cde8d9" stroke="#9ecbb3" strokeWidth="1.5" />

        {/* Laptop Screen Frame */}
        <rect
          x="52"
          y="38"
          width="192"
          height="120"
          rx="12"
          fill="#22352f"
          stroke="#3b574e"
          strokeWidth="2"
        />
        <rect x="60" y="46" width="176" height="104" rx="7" fill="#f4faf6" />

        {/* Presenter Video Card inside Screen */}
        <rect x="66" y="52" width="96" height="68" rx="6" fill="#dcefe4" />
        {/* Presenter Silhouette */}
        <circle cx="114" cy="75" r="11" fill="#264b3f" />
        <path d="M94 120c0-14 9-22 20-22s20 8 20 22H94z" fill="#2b594a" />
        {/* Screen Video Bar */}
        <rect x="66" y="124" width="96" height="18" rx="5" fill="#ffffff" stroke="#d5eadf" />
        <circle cx="76" cy="133" r="5" fill="#176b4b" />
        <path d="M74.5 130.5l4 2.5-4 2.5v-5z" fill="#ffffff" />
        <rect x="86" y="131" width="66" height="4" rx="2" fill="#d7ebe0" />
        <rect x="86" y="131" width="38" height="4" rx="2" fill="#1f855c" />

        {/* Mini Chart & Score Ring inside Screen */}
        <rect x="168" y="52" width="62" height="36" rx="6" fill="#ffffff" stroke="#d5eadf" />
        <rect x="176" y="70" width="6" height="12" rx="1.5" fill="#89d1ad" />
        <rect x="186" y="64" width="6" height="18" rx="1.5" fill="#46a87d" />
        <rect x="196" y="67" width="6" height="15" rx="1.5" fill="#89d1ad" />
        <rect x="206" y="59" width="6" height="23" rx="1.5" fill="#176b4b" />
        <rect x="216" y="62" width="6" height="20" rx="1.5" fill="#46a87d" />

        <rect x="168" y="92" width="62" height="50" rx="6" fill="#ffffff" stroke="#d5eadf" />
        <circle cx="199" cy="117" r="18" stroke="#dff2e7" strokeWidth="4.5" />
        <circle
          cx="199"
          cy="117"
          r="18"
          stroke="#1f855c"
          strokeWidth="4.5"
          strokeDasharray="96 114"
          strokeLinecap="round"
          transform="rotate(-90 199 117)"
        />
        <text
          x="199"
          y="119"
          textAnchor="middle"
          fontSize="11"
          fontWeight="800"
          fill="#172b25"
          fontFamily="Inter, sans-serif"
        >
          92
        </text>
        <text
          x="199"
          y="128"
          textAnchor="middle"
          fontSize="6.5"
          fontWeight="600"
          fill="#68766f"
          fontFamily="Inter, sans-serif"
        >
          /100
        </text>

        {/* Laptop Base */}
        <path d="M36 160h224l12 20c2 3 0 6-4 6H28c-4 0-6-3-4-6l12-20z" fill="#e5efe9" stroke="#b9d1c4" strokeWidth="1.5" />
        <rect x="122" y="176" width="52" height="4" rx="2" fill="#b4cec0" />
      </svg>
    </div>
  );
}

const NAV_LINKS = [
  "Tính năng",
  "Quy trình phân tích",
  "Đề án PBL6",
  "Quản trị viên",
];

interface LandingPageProps {
  onLogin: () => void;
  onSignUp: () => void;
  onAdmin: () => void;
}

export default function LandingPage({
  onLogin,
  onSignUp,
  onAdmin,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState("Tính năng");

  const bottomReasons = [
    {
      title: "Tại sao nên sử dụng AI Coach?",
      sub: "",
      isHeading: true,
      iconBg: "bg-[#176b4b] text-white",
      icon: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z" />
        </svg>
      ),
    },
    {
      title: "Đánh giá khách quan",
      sub: "Dựa trên công nghệ AI hiện đại",
      iconBg: "bg-[#e3f4eb] text-[#176b4b]",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" />
        </svg>
      ),
    },
    {
      title: "Cải thiện rõ rệt",
      sub: "Với dữ liệu phân tích chi tiết",
      iconBg: "bg-[#e3f4eb] text-[#176b4b]",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <rect x="4" y="13" width="3.5" height="7" rx="1" fill="currentColor" />
          <rect x="10.25" y="8" width="3.5" height="12" rx="1" fill="currentColor" />
          <rect x="16.5" y="4" width="3.5" height="16" rx="1" fill="currentColor" />
        </svg>
      ),
    },
    {
      title: "Luyện tập linh hoạt",
      sub: "Mọi lúc, mọi nơi",
      iconBg: "bg-[#e3f4eb] text-[#176b4b]",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path
            d="M22 10L12 5 2 10l10 5 10-5z"
            fill="currentColor"
          />
          <path
            d="M6 12.5v4.5c0 1.6 2.7 3 6 3s6-1.4 6-3v-4.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
    {
      title: "Tự tin thuyết trình",
      sub: "Vững vàng hơn mỗi ngày",
      iconBg: "bg-[#e3f4eb] text-[#176b4b]",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path
            d="M6 4h12v5a6 6 0 0 1-12 0V4z"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M6 6H4a2 2 0 0 0 0 4h2M18 6h2a2 2 0 0 1 0 4h-2M12 15v4M8 21h8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
  ];

  return (
    <div
      className="min-h-screen flex flex-col overflow-x-hidden font-[Inter,sans-serif] text-[#172b25]"
      style={{
        background:
          "radial-gradient(ellipse at 65% 20%, #e4f6ec 0%, #f3fbf6 48%, #eef9f2 100%)",
      }}
    >
      {/* Navigation */}
      <nav className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-[#e5eee9]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8">
          <div className="flex items-center justify-between h-20">
            {/* Logo */}
            <div className="flex items-center">
              <BrandLogo height={68} className="h-14 sm:h-16 w-auto max-w-[260px]" />
            </div>

            {/* Center Links */}
            <div className="hidden md:flex items-center gap-8 h-full">
              {NAV_LINKS.map((link) => {
                const isActive = activeNav === link;
                return (
                  <button
                    key={link}
                    type="button"
                    onClick={() => {
                      setActiveNav(link);
                      if (link === "Quản trị viên") onAdmin();
                    }}
                    className={`relative h-full inline-flex items-center gap-1.5 text-[13.5px] transition-colors ${
                      isActive
                        ? "font-semibold text-[#176b4b]"
                        : "font-medium text-[#5f6f67] hover:text-[#172b25]"
                    }`}
                  >
                    {link === "Tính năng" && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5z"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                    <span>{link}</span>
                    {isActive && (
                      <span className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-[#176b4b]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Right CTAs */}
            <div className="hidden md:flex items-center gap-3">
              <button
                type="button"
                onClick={onLogin}
                aria-label="Thông báo"
                className="relative p-2 rounded-full text-[#5f6f67] hover:text-[#172b25] hover:bg-[#edf7f1] transition-colors"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#e5484d] ring-2 ring-white" />
              </button>
              <button
                type="button"
                onClick={onLogin}
                className="px-4 py-2 rounded-full text-[13.5px] font-semibold text-[#172b25] hover:bg-[#edf7f1] transition-colors whitespace-nowrap"
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={onSignUp}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#176b4b] hover:bg-[#14583e] text-white text-[13.5px] font-semibold transition-colors whitespace-nowrap"
              >
                <span>Bắt đầu luyện tập</span>
                <ArrowRight />
              </button>
            </div>

            {/* Mobile menu button */}
            <button
              type="button"
              className="md:hidden p-2 rounded-lg text-[#68766f] hover:text-[#172b25]"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Mở menu"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 6h16M4 12h16M4 18h16"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#e5eee9] bg-white px-5 py-4 space-y-3">
            {NAV_LINKS.map((link) => (
              <button
                key={link}
                type="button"
                onClick={() => {
                  setActiveNav(link);
                  if (link === "Quản trị viên") onAdmin();
                  setMobileMenuOpen(false);
                }}
                className="block text-left w-full text-[13.5px] font-medium text-[#5f6f67] hover:text-[#172b25]"
              >
                {link}
              </button>
            ))}
            <div className="flex flex-col gap-2 pt-3 border-t border-[#e5eee9]">
              <button
                type="button"
                onClick={onLogin}
                className="w-full h-10 rounded-full border border-[#dce6e0] text-[13.5px] font-semibold text-[#172b25]"
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={onSignUp}
                className="w-full h-10 rounded-full bg-[#176b4b] text-white text-[13.5px] font-semibold"
              >
                Bắt đầu luyện tập
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* Hero Section */}
      <section className="relative flex-1 flex flex-col justify-between pt-10 pb-8 lg:pt-12">
        {/* Full-bleed layered flowing pastel mint wave watermarks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <svg
            viewBox="0 0 1440 760"
            className="w-full h-full"
            preserveAspectRatio="none"
          >
            {/* Top sweeping pastel wave */}
            <path
              d="M0,180 C260,70 520,270 860,150 C1120,60 1290,140 1440,70 L1440,0 L0,0 Z"
              fill="#dcf3e6"
              opacity="0.7"
            />
            {/* Top-right layered ribbon wave */}
            <path
              d="M660,0 C840,140 1120,65 1440,220 L1440,0 Z"
              fill="#cdecd9"
              opacity="0.65"
            />
            {/* Mid-canvas flowing diagonal wave */}
            <path
              d="M0,490 C280,380 560,570 920,430 C1180,330 1330,400 1440,350 L1440,760 L0,760 Z"
              fill="#e3f6eb"
              opacity="0.75"
            />
            {/* Second mid-bottom rolling wave */}
            <path
              d="M0,580 C340,660 660,470 1020,560 C1230,615 1350,530 1440,510 L1440,760 L0,760 Z"
              fill="#d4f0e0"
              opacity="0.75"
            />
            {/* Soft radial watermark circles */}
            <circle cx="150" cy="430" r="160" fill="#d7f1e3" opacity="0.5" />
            <circle cx="810" cy="330" r="200" fill="#ccebd9" opacity="0.45" />
          </svg>
          <span className="absolute top-12 left-[42%] text-[#6fc59e] text-[18px] opacity-75">✦</span>
          <span className="absolute top-24 left-[45%] text-[#6fc59e] text-[12px] opacity-60">✦</span>
          <span className="absolute top-16 right-[18%] text-[#6fc59e] text-[15px] opacity-65">✦</span>
        </div>

        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-5 sm:px-8 my-auto">
          <div className="grid lg:grid-cols-12 gap-6 xl:gap-8 items-center">
            {/* Left + Center Illustration (7 cols) */}
            <div className="lg:col-span-7 flex items-end justify-between gap-3">
              <div className="space-y-5 max-w-[490px] flex-1 min-w-0">
                {/* Pill Badge */}
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#e3f4eb] border border-[#cdebd9] text-[#176b4b] text-[12.5px] font-semibold">
                  <span>✦</span>
                  <span>Hệ thống hỗ trợ huấn luyện thuyết trình bằng AI</span>
                </div>

                {/* Main Headline */}
                <h1 className="text-[30px] sm:text-[36px] xl:text-[42px] font-extrabold text-[#172b25] leading-[1.16] tracking-tight">
                  Nâng cao kỹ năng thuyết trình với{" "}
                  <span className="text-[#176b4b] block">
                    AI Multimodal Coach
                  </span>
                </h1>

                {/* Subheadline */}
                <p className="text-[15px] sm:text-[16px] text-[#5f6f67] leading-relaxed">
                  Phân tích video và giọng nói của sinh viên theo thời gian thực.
                  Đo lường mức độ giao tiếp mắt, tư thế, tốc độ nói và từ đệm với
                  phản hồi khách quan và chi tiết từ AI.
                </p>

                {/* CTAs */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onSignUp}
                    className="inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-full bg-[#176b4b] hover:bg-[#14583e] text-white text-[14px] font-semibold transition-colors whitespace-nowrap"
                  >
                    <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                      <svg width="10" height="10" viewBox="0 0 12 12" fill="white">
                        <polygon points="3 2 10 6 3 10 3 2" />
                      </svg>
                    </span>
                    <span>Bắt đầu luyện tập ngay</span>
                    <ArrowRight />
                  </button>

                  <button
                    type="button"
                    onClick={onLogin}
                    className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-white border border-[#cfe3d7] hover:border-[#176b4b]/40 hover:bg-[#f6fbf8] text-[#172b25] text-[14px] font-semibold transition-colors whitespace-nowrap"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-[#176b4b]">
                      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                      <polygon points="10 8.5 16 12 10 15.5 10 8.5" fill="currentColor" />
                    </svg>
                    <span>Xem demo hệ thống</span>
                  </button>
                </div>

                {/* Feature Highlights */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-full bg-[#e3f4eb] border border-[#cdebd9] text-[#176b4b] flex items-center justify-center flex-shrink-0">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <span className="text-[12.5px] font-medium text-[#172b25] leading-snug">
                      Bóc băng lời nói &amp; phát hiện từ đệm
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-full bg-[#e3f4eb] border border-[#cdebd9] text-[#176b4b] flex items-center justify-center flex-shrink-0">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                        <rect x="3" y="6" width="13" height="12" rx="2" stroke="currentColor" strokeWidth="2" />
                        <path d="M16 10l5-3v10l-5-3v-4z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <span className="text-[12.5px] font-medium text-[#172b25] leading-snug">
                      Tải tệp video MP4 &amp; WebM
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-full bg-[#e3f4eb] border border-[#cdebd9] text-[#176b4b] flex items-center justify-center flex-shrink-0">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M12 3l8 3.5v6c0 4.8-3.4 9-8 10.5-4.6-1.5-8-5.7-8-10.5v-6L12 3z"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                        <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <span className="text-[12.5px] font-medium text-[#172b25] leading-snug">
                      Báo cáo phân tích đa chiều
                    </span>
                  </div>
                </div>
              </div>

              <HeroLaptopIllustration />
            </div>

            {/* Right Column: Sample Analysis Card (5 cols) */}
            <div className="lg:col-span-5 relative z-20">
              <div className="bg-white rounded-[22px] border border-[#e5eee9] p-6 space-y-4 max-w-lg mx-auto lg:ml-auto">
                {/* Card Header */}
                <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#e5eee9]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-[#e3f4eb] text-[#176b4b] flex items-center justify-center flex-shrink-0">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                        <rect x="4" y="12" width="3.5" height="8" rx="1" fill="currentColor" />
                        <rect x="10.25" y="7" width="3.5" height="13" rx="1" fill="currentColor" />
                        <rect x="16.5" y="3" width="3.5" height="17" rx="1" fill="currentColor" />
                      </svg>
                    </div>
                    <div>
                      <h2 className="text-[14.5px] font-bold text-[#172b25] leading-tight">
                        Báo cáo phân tích phiên mẫu
                      </h2>
                      <span className="text-[12px] text-[#75817b]">
                        Bảo vệ đề án PBL6 · 04:32
                      </span>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#dff3e8] text-[#176b4b] text-[12px] font-bold whitespace-nowrap">
                    85/100 Điểm
                  </span>
                </div>

                {/* Core Metrics Grid */}
                <div className="grid grid-cols-2 gap-3.5">
                  <div className="bg-[#f4faf6] rounded-2xl p-3.5 border border-[#e1f1e8] space-y-1">
                    <div className="flex items-center gap-1.5 text-[#176b4b]">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"
                          stroke="currentColor"
                          strokeWidth="2"
                        />
                        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
                      </svg>
                      <span className="text-[12px] font-semibold">Giao tiếp mắt</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <p className="text-[22px] font-extrabold text-[#172b25] tabular-nums">
                        88%
                      </p>
                      <span className="text-[12px] font-semibold text-[#1f855c]">
                        ↑ +3%
                      </span>
                    </div>
                    <span className="text-[11.5px] text-[#68766f] block">
                      Vượt mức chuẩn 70%
                    </span>
                  </div>

                  <div className="bg-[#f4faf6] rounded-2xl p-3.5 border border-[#e1f1e8] space-y-1">
                    <div className="flex items-center gap-1.5 text-[#176b4b]">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"
                          stroke="currentColor"
                          strokeWidth="2"
                        />
                        <path
                          d="M19 10v2a7 7 0 0 1-14 0v-2"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="text-[12px] font-semibold">Tốc độ nói</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <p className="text-[22px] font-extrabold text-[#172b25] tabular-nums">
                        158 WPM
                      </p>
                      <span className="text-[12px] font-semibold text-[#1f855c]">
                        ↑ +12%
                      </span>
                    </div>
                    <span className="text-[11.5px] text-[#68766f] block">
                      Khoảng tối ưu
                    </span>
                  </div>
                </div>

                {/* Detail Progress bars */}
                <div className="space-y-3 pt-1">
                  <ProgressBar label="Ngôn ngữ cơ thể & Cử chỉ" value={78} />
                  <ProgressBar label="Âm lượng & Biểu cảm giọng nói" value={82} />
                  <ProgressBar label="Hạn chế từ đệm (à, ừm)" value={90} />
                </div>

                {/* Constructive AI Feedback */}
                <div className="bg-[#e8f6ee] rounded-2xl p-4 border border-[#cdebd9] flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-[#176b4b] text-white flex items-center justify-center flex-shrink-0 text-[12px] font-bold mt-0.5">
                    ✓
                  </div>
                  <div className="space-y-1 min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-[#172b25]">
                      Đánh giá từ AI Coach
                    </p>
                    <p className="text-[12px] text-[#4f5f57] leading-relaxed">
                      Bạn duy trì giao tiếp mắt tốt. Nên giữ khoảng ngắt nhịp
                      1–2 giây khi chuyển đổi luận điểm để hội đồng tiếp thu trọn vẹn hơn.
                    </p>
                  </div>
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="text-[#e09b2d] flex-shrink-0 mt-0.5"
                  >
                    <path
                      d="M12 2v2M4.93 4.93l1.41 1.41M2 12h2M20 12h2M17.66 6.34l1.41-1.41"
                      stroke="#f0b449"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                    <path
                      d="M9 18h6M10 21h4M12 6a4.5 4.5 0 0 0-2.7 8.1c.48.36.75.9.87 1.48l.08.42h3.5l.08-.42c.12-.58.39-1.12.87-1.48A4.5 4.5 0 0 0 12 6z"
                      fill="#fde6a2"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom 5-Pillar Value Strip */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-5 sm:px-8 pt-10">
          <div className="bg-white/95 backdrop-blur-sm border border-[#e5eee9] rounded-[22px] px-5 py-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-center">
            {bottomReasons.map(({ title, sub, isHeading, iconBg, icon }) => (
              <div key={title} className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${iconBg}`}
                >
                  {icon}
                </div>
                <div className="min-w-0">
                  <p
                    className={`leading-snug ${
                      isHeading
                        ? "text-[14px] font-bold text-[#172b25]"
                        : "text-[13.5px] font-bold text-[#172b25]"
                    }`}
                  >
                    {title}
                  </p>
                  {sub && (
                    <p className="text-[12px] text-[#68766f] mt-0.5">{sub}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Soft bottom rolling pastel hills */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 inset-x-0 h-20 overflow-hidden opacity-75"
        >
          <svg viewBox="0 0 1440 80" className="w-full h-full" preserveAspectRatio="none">
            <path
              d="M0,55 C280,15 580,75 900,32 C1150,0 1320,45 1440,22 L1440,80 L0,80 Z"
              fill="#dff2e7"
            />
          </svg>
        </div>
      </section>
    </div>
  );
}

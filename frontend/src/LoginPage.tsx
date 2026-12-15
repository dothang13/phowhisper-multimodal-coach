import { useState } from "react";
import { BrandLogo } from "./components/common";
import { useAuth } from "./context/AuthContext";
import { UserRole } from "./types";

function EyeOpenIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function EyeClosedIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="1"
        y1="1"
        x2="23"
        y2="23"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface LoginPageProps {
  onBack: () => void;
  onSignUp?: () => void;
  onLoginSuccess?: (role: UserRole) => void;
}

export default function LoginPage({
  onBack,
  onSignUp,
  onLoginSuccess,
}: LoginPageProps) {
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateEmail = (value: string): string | null => {
    const trimmed = value.trim();
    if (!trimmed) return "Vui lòng nhập địa chỉ email.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return "Địa chỉ email không đúng định dạng.";
    }
    return null;
  };

  const validatePassword = (value: string): string | null => {
    if (!value) return "Vui lòng nhập mật khẩu.";
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const nextEmailError = validateEmail(email);
    const nextPasswordError = validatePassword(password);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);

    if (nextEmailError || nextPasswordError) return;

    setIsSubmitting(true);

    try {
      const result = await login(email.trim(), password);
      setIsSubmitting(false);

      if (result.success && result.user) {
        if (onLoginSuccess) {
          onLoginSuccess(result.user.role);
        }
      } else {
        setPassword("");
        setErrorMessage(result.message || "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.");
      }
    } catch {
      setIsSubmitting(false);
      setPassword("");
      setErrorMessage("Đã xảy ra lỗi không xác định. Vui lòng thử lại sau.");
    }
  };

  return (
    <div
      className="min-h-screen flex font-[Inter,sans-serif] text-[#172b25]"
      style={{
        background:
          "radial-gradient(ellipse at 80% 0%, #e7f7ee 0%, #f5faf7 45%, #f4faf6 100%)",
      }}
    >
      {/* LEFT COLUMN — Brand Presentation (Pastel Mint) */}
      <div
        className="hidden lg:flex lg:w-1/2 relative border-r border-[#dcefe4] flex-col items-center justify-center p-12 overflow-hidden"
        style={{
          background:
            "radial-gradient(ellipse at 25% 20%, #dff5e9 0%, #f2fbf6 55%, #e8f7ef 100%)",
        }}
      >
        {/* Decorative Pastel Waves & Sparkles */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg viewBox="0 0 720 900" className="w-full h-full opacity-80" preserveAspectRatio="none">
            <path d="M0,180 C180,80 420,240 720,110 L720,0 L0,0 Z" fill="#d5f0e1" opacity="0.65" />
            <path d="M0,700 C240,600 480,780 720,650 L720,900 L0,900 Z" fill="#d5f0e1" opacity="0.7" />
            <circle cx="560" cy="260" r="140" fill="#ccebd9" opacity="0.4" />
          </svg>
          <span className="absolute top-16 right-20 text-[#6fc59e] text-[18px] opacity-75">✦</span>
          <span className="absolute top-28 right-32 text-[#6fc59e] text-[12px] opacity-60">✦</span>
        </div>

        <div className="relative z-10 max-w-[430px] w-full flex flex-col gap-7">
          {/* Logo */}
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center group self-start transition-opacity hover:opacity-85"
            aria-label="Về trang chủ"
          >
            <BrandLogo height={72} className="h-16 sm:h-[72px] w-auto max-w-[260px]" />
          </button>

          {/* Value Prop */}
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e3f4eb] border border-[#cdebd9] text-[#176b4b] text-[12px] font-semibold">
              <span>✦</span>
              <span>AI Multimodal Presentation Coach</span>
            </div>
            <h2 className="text-[34px] font-extrabold leading-[1.2] tracking-tight text-[#172b25]">
              Tự tin bảo vệ{" "}
              <span className="text-[#176b4b]">đề án thuyết trình</span>
            </h2>
            <p className="text-[14.5px] text-[#5f6f67] leading-relaxed">
              Nền tảng ứng dụng AI đa phương thức giúp sinh viên phân tích ánh
              mắt, nhịp độ nói, từ đệm và ngôn ngữ cơ thể theo thời gian thực.
            </p>
          </div>

          {/* Clean Metric Feature Card */}
          <div className="rounded-[20px] p-5 flex items-start gap-3.5 border border-[#dcefe4] bg-white/95">
            <div className="w-10 h-10 rounded-2xl bg-[#dff3e8] text-[#176b4b] flex items-center justify-center flex-shrink-0 font-bold text-sm">
              ✓
            </div>
            <div className="space-y-1 flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold text-[#176b4b] uppercase tracking-wider">
                  Phiên mẫu gần nhất
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#dff3e8] text-[#176b4b] text-[11.5px] font-semibold">
                  Tối ưu
                </span>
              </div>
              <p className="text-[14px] font-semibold text-[#172b25]">
                Tốc độ nói: 145 WPM · Giao tiếp mắt: 88%
              </p>
              <p className="text-[12px] text-[#68766f]">
                Đạt chuẩn thuyết trình bảo vệ đề tài tốt nghiệp PBL6
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN — Login Form */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center px-5 sm:px-10 py-10 relative">
        <div className="w-full max-w-[440px] bg-white border border-[#e5eee9] rounded-[24px] p-7 sm:p-8 space-y-6">
          {/* Logo for mobile */}
          <button
            type="button"
            onClick={onBack}
            className="lg:hidden inline-flex items-center self-start"
            aria-label="Về trang chủ"
          >
            <BrandLogo height={56} className="h-14 w-auto max-w-[220px]" />
          </button>

          {/* Headline */}
          <div className="space-y-1">
            <h1 className="text-[26px] font-bold text-[#172b25] tracking-tight">
              Chào mừng trở lại
            </h1>
            <p className="text-[13.5px] text-[#68766f]">
              Đăng nhập bằng tài khoản được cấp để tiếp tục phiên làm việc.
            </p>
          </div>

          {/* Error Alert */}
          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-[13px] flex items-start gap-2.5 animate-fade-in"
            >
              <svg className="w-4 h-4 flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z"
                  clipRule="evenodd"
                />
              </svg>
              <div className="flex-1 font-medium leading-relaxed">{errorMessage}</div>
            </div>
          )}

          {/* Form */}
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            {/* Email Field */}
            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-semibold text-[#172b25]" htmlFor="email">
                Địa chỉ Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError(null);
                  if (errorMessage) setErrorMessage(null);
                }}
                onBlur={() => setEmailError(validateEmail(email))}
                className={`w-full h-11 px-3.5 text-[13.5px] font-medium text-[#172b25] bg-[#f5faf7] focus:bg-white rounded-xl border outline-none transition-all ${
                  emailError
                    ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]"
                    : "border-[#dcefe4] focus:border-[#176b4b] focus:ring-1 focus:ring-[#176b4b]"
                }`}
              />
              {emailError && (
                <p className="text-[12px] font-medium text-[#DC2626]">{emailError}</p>
              )}
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-semibold text-[#172b25]" htmlFor="password">
                Mật khẩu
              </label>
              <div className="relative flex items-center">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  onBlur={() => setPasswordError(validatePassword(password))}
                  className={`w-full h-11 px-3.5 pr-11 text-[13.5px] font-medium text-[#172b25] bg-[#f5faf7] focus:bg-white rounded-xl border outline-none transition-all ${
                    passwordError
                      ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]"
                      : "border-[#dcefe4] focus:border-[#176b4b] focus:ring-1 focus:ring-[#176b4b]"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 p-1 text-[#68766f] hover:text-[#172b25] transition-colors"
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? <EyeClosedIcon /> : <EyeOpenIcon />}
                </button>
              </div>
              {passwordError && (
                <p className="text-[12px] font-medium text-[#DC2626]">{passwordError}</p>
              )}
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 rounded-xl bg-[#176b4b] hover:bg-[#14583e] disabled:opacity-60 text-white text-[14px] font-semibold transition-colors"
              >
                {isSubmitting ? "Đang xác thực..." : "Đăng nhập"}
              </button>
            </div>
          </form>

          {/* Sign Up Link */}
          <p className="text-center text-[13px] text-[#68766f] pt-1">
            Chưa có tài khoản?{" "}
            <button
              type="button"
              onClick={onSignUp}
              className="font-semibold text-[#176b4b] hover:underline"
            >
              Đăng ký ngay
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

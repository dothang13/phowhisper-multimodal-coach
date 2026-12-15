import { useState } from "react";
import { BrandLogo } from "./components/common";
import { useAuth } from "./context/AuthContext";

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

function SkillMetricRow({ label, score }: { label: string; score: number }) {
  return (
    <div className="flex items-center justify-between gap-3 text-[12.5px]">
      <span className="text-[#5f6f67] font-medium w-32 truncate">{label}</span>
      <div className="flex-1 h-2 bg-[#e5f1ea] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full bg-[#1f855c]"
          style={{ width: `${score}%` }}
        />
      </div>
      <span className="font-bold text-[#176b4b] w-9 text-right font-mono tabular-nums">
        {score}%
      </span>
    </div>
  );
}

interface SignUpPageProps {
  onBack: () => void;
  onLogin: () => void;
}

export default function SignUpPage({
  onBack,
  onLogin,
}: SignUpPageProps) {
  const { register } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(true);

  const [formError, setFormError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateName = (value: string): string | null => {
    if (!value.trim()) return "Vui lòng nhập họ và tên.";
    return null;
  };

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
    if (value.length < 8) return "Mật khẩu phải có độ dài tối thiểu 8 ký tự.";
    return null;
  };

  const validateConfirmPassword = (value: string, passValue: string): string | null => {
    if (!value) return "Vui lòng xác nhận mật khẩu.";
    if (value !== passValue) return "Mật khẩu xác nhận không khớp.";
    return null;
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    const nextNameError = validateName(name);
    const nextEmailError = validateEmail(email);
    const nextPasswordError = validatePassword(password);
    const nextConfirmError = validateConfirmPassword(confirmPassword, password);

    setNameError(nextNameError);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    setConfirmPasswordError(nextConfirmError);

    if (nextNameError || nextEmailError || nextPasswordError || nextConfirmError) {
      return;
    }

    if (!agreeTerms) {
      setFormError("Vui lòng đồng ý với Điều khoản sử dụng.");
      return;
    }

    setIsSubmitting(true);
    const result = await register(email.trim(), password, name.trim());
    setIsSubmitting(false);

    if (result.success) {
      setSuccessMessage("Đăng ký tài khoản thành công! Bạn có thể chuyển sang đăng nhập ngay bây giờ.");
    } else {
      setFormError(result.message || "Đăng ký không thành công. Vui lòng thử lại.");
    }
  }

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
              Bắt đầu hành trình thuyết trình{" "}
              <span className="text-[#176b4b]">tự tin &amp; chuyên nghiệp</span>
            </h2>
            <p className="text-[14.5px] text-[#5f6f67] leading-relaxed">
              Hệ thống huấn luyện thông minh giúp bạn tự động đánh giá từng phiên
              thuyết trình, chỉ ra điểm mạnh và lộ trình cải thiện cá nhân.
            </p>
          </div>

          {/* Clean Skill Preview Card */}
          <div className="rounded-[20px] p-5 space-y-4 border border-[#dcefe4] bg-white/95">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[14px] font-bold text-[#172b25]">
                  Đánh giá 5 kỹ năng thuyết trình cốt lõi
                </p>
                <p className="text-[12px] text-[#68766f] mt-0.5">
                  Tự động cập nhật sau mỗi phiên luyện tập
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-[#dff3e8] text-[#176b4b] text-[11.5px] font-semibold whitespace-nowrap">
                AI Analysis
              </span>
            </div>
            <div className="space-y-2.5 pt-2 border-t border-[#e5eee9]">
              <SkillMetricRow label="Giao tiếp mắt" score={85} />
              <SkillMetricRow label="Tốc độ nói" score={72} />
              <SkillMetricRow label="Ngôn ngữ cơ thể" score={68} />
              <SkillMetricRow label="Độ rõ âm sắc" score={90} />
              <SkillMetricRow label="Hạn chế từ đệm" score={75} />
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN — Registration Form */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center px-5 sm:px-10 py-10">
        <div className="w-full max-w-[440px] bg-white border border-[#e5eee9] rounded-[24px] p-7 sm:p-8 space-y-5">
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
              Tạo tài khoản mới
            </h1>
            <p className="text-[13.5px] text-[#68766f]">
              Đăng ký để bắt đầu trải nghiệm AI Huấn luyện viên thuyết trình.
            </p>
          </div>

          {/* Success message banner */}
          {successMessage && (
            <div className="p-4 rounded-xl bg-[#e3f4eb] border border-[#cdebd9] text-[#176b4b] text-[13px] space-y-3 animate-fade-in">
              <div className="flex items-start gap-2.5">
                <svg className="w-5 h-5 flex-shrink-0 text-[#176b4b] mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
                </svg>
                <div className="leading-relaxed font-medium">{successMessage}</div>
              </div>
              <button
                type="button"
                onClick={onLogin}
                className="w-full h-9 rounded-xl bg-[#176b4b] hover:bg-[#14583e] text-white text-[13px] font-semibold transition-colors"
              >
                Đến trang Đăng nhập
              </button>
            </div>
          )}

          {/* Form Error */}
          {formError && (
            <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-[13px] flex items-start gap-2.5 animate-fade-in">
              <svg className="w-4 h-4 flex-shrink-0 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
              </svg>
              <div className="flex-1 font-medium leading-relaxed">{formError}</div>
            </div>
          )}

          {/* Form */}
          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            {/* Full Name */}
            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-semibold text-[#172b25]" htmlFor="name">
                Họ và tên
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError(null);
                  if (formError) setFormError(null);
                }}
                onBlur={() => setNameError(validateName(name))}
                className={`w-full h-11 px-3.5 text-[13.5px] font-medium text-[#172b25] bg-[#f5faf7] focus:bg-white rounded-xl border outline-none transition-all ${
                  nameError
                    ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]"
                    : "border-[#dcefe4] focus:border-[#176b4b] focus:ring-1 focus:ring-[#176b4b]"
                }`}
              />
              {nameError && (
                <p className="text-[12px] font-medium text-[#DC2626]">{nameError}</p>
              )}
            </div>

            {/* Email */}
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
                  if (formError) setFormError(null);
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

            {/* Password */}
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
                    if (confirmPasswordError) setConfirmPasswordError(null);
                    if (formError) setFormError(null);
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

            {/* Confirm Password */}
            <div className="space-y-1.5">
              <label
                className="block text-[12.5px] font-semibold text-[#172b25]"
                htmlFor="confirmPassword"
              >
                Xác nhận mật khẩu
              </label>
              <div className="relative flex items-center">
                <input
                  id="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (confirmPasswordError) setConfirmPasswordError(null);
                    if (formError) setFormError(null);
                  }}
                  onBlur={() =>
                    setConfirmPasswordError(validateConfirmPassword(confirmPassword, password))
                  }
                  className={`w-full h-11 px-3.5 pr-11 text-[13.5px] font-medium text-[#172b25] bg-[#f5faf7] focus:bg-white rounded-xl border outline-none transition-all ${
                    confirmPasswordError
                      ? "border-[#DC2626] focus:border-[#DC2626] focus:ring-1 focus:ring-[#DC2626]"
                      : "border-[#dcefe4] focus:border-[#176b4b] focus:ring-1 focus:ring-[#176b4b]"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3.5 p-1 text-[#68766f] hover:text-[#172b25] transition-colors"
                  aria-label={showConfirm ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showConfirm ? <EyeClosedIcon /> : <EyeOpenIcon />}
                </button>
              </div>
              {confirmPasswordError && (
                <p className="text-[12px] font-medium text-[#DC2626]">
                  {confirmPasswordError}
                </p>
              )}
            </div>

            {/* Terms checkbox */}
            <div className="flex items-center gap-2 pt-1">
              <input
                id="terms"
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="w-4 h-4 rounded border-[#dcefe4] text-[#176b4b] focus:ring-[#176b4b] accent-[#176b4b]"
              />
              <label htmlFor="terms" className="text-[12.5px] text-[#68766f]">
                Tôi đồng ý với{" "}
                <a href="#" className="text-[#176b4b] font-semibold hover:underline">
                  Điều khoản sử dụng
                </a>{" "}
                và{" "}
                <a href="#" className="text-[#176b4b] font-semibold hover:underline">
                  Chính sách bảo mật
                </a>
              </label>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={!agreeTerms || isSubmitting}
              className="w-full h-11 rounded-xl bg-[#176b4b] hover:bg-[#14583e] disabled:opacity-60 text-white text-[14px] font-semibold transition-colors mt-1"
            >
              {isSubmitting ? "Đang xử lý..." : "Đăng ký tài khoản"}
            </button>
          </form>

          {/* Login Footer */}
          <p className="text-center text-[13px] text-[#68766f] pt-1">
            Đã có tài khoản?{" "}
            <button
              type="button"
              onClick={onLogin}
              className="font-semibold text-[#176b4b] hover:underline"
            >
              Đăng nhập
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

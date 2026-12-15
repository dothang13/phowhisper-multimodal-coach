import { useState, useRef } from "react";
import Sidebar, { UserRole } from "./Sidebar";
import { Button, Badge } from "./components/common";
import { useAuth } from "./context/AuthContext";
import { authService } from "./services/authService";

/* ── Form Field Label ────────────────────────────────────── */
function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="block text-[12px] font-semibold text-[#68766f] uppercase tracking-wider mb-1.5">
      {children}
    </label>
  );
}

/* ── Standard Text Input ─────────────────────────────────── */
function FormInput({
  value,
  onChange,
  type = "text",
  placeholder,
  readOnly,
  suffix,
}: {
  value: string;
  onChange?: (v: string) => void;
  type?: string;
  placeholder?: string;
  readOnly?: boolean;
  suffix?: string;
}) {
  return (
    <div className="relative">
      <input
        type={type}
        value={value}
        readOnly={readOnly}
        placeholder={placeholder}
        onChange={(e) => onChange?.(e.target.value)}
        className="w-full h-10 bg-[#f5faf7] text-[#172b25] text-[13.5px] font-medium rounded-xl px-3.5 outline-none border border-[#dcefe4] focus:border-[#176b4b] focus:ring-1 focus:ring-[#176b4b] focus:bg-white transition-all placeholder:text-[#75817b]/60"
        style={{ paddingRight: suffix ? "3.2rem" : undefined }}
      />
      {suffix && (
        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[12px] font-medium text-[#69766F] pointer-events-none select-none">
          {suffix}
        </span>
      )}
    </div>
  );
}

/* ── Password Input with Toggle ──────────────────────────── */
function PasswordInput({
  value,
  onChange,
  hasError,
}: {
  value: string;
  onChange: (v: string) => void;
  hasError?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div
      className={`flex items-center h-10 bg-[#f5faf7] rounded-xl border transition-all overflow-hidden focus-within:bg-white ${
        hasError
          ? "border-[#DC2626] focus-within:border-[#DC2626] focus-within:ring-1 focus-within:ring-[#DC2626]"
          : "border-[#dcefe4] focus-within:border-[#176b4b] focus-within:ring-1 focus-within:ring-[#176b4b]"
      }`}
    >
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex-1 bg-transparent text-[#172b25] text-[13.5px] font-medium px-3.5 outline-none"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="px-3.5 text-[12px] font-medium text-[#69766F] hover:text-[#24312B] transition-colors"
      >
        {show ? "Ẩn" : "Hiện"}
      </button>
    </div>
  );
}

/* ── Password Strength Indicator ─────────────────────────── */
function PasswordStrength({ value }: { value: string }) {
  const score =
    value.length === 0
      ? 0
      : value.length < 6
      ? 1
      : value.length < 10
      ? 2
      : /[A-Z]/.test(value) && /[0-9]/.test(value)
      ? 4
      : 3;
  const labels = ["", "Yếu", "Trung bình", "Khá", "Mạnh"];
  if (value.length === 0) return null;
  return (
    <div className="flex items-center gap-2 mt-2">
      <div className="flex gap-1.5 flex-1">
        {[1, 2, 3, 4].map((b) => (
          <div
            key={b}
            className={`h-1.5 flex-1 rounded-full transition-all duration-200 ${
              b <= score ? "bg-[#276749]" : "bg-[#DCE5DF]"
            }`}
          />
        ))}
      </div>
      <span className="text-[11px] font-semibold text-[#276749]">
        {labels[score]}
      </span>
    </div>
  );
}

/* ── Avatar Uploader ─────────────────────────────────────── */
function AvatarUpload({
  avatarText = "SV",
  avatarUrl,
  uploading,
  onUpload,
}: {
  avatarText?: string;
  avatarUrl?: string | null;
  uploading?: boolean;
  onUpload: (file: File) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setLocalPreview(URL.createObjectURL(f));
    onUpload(f);
    e.target.value = "";
  }

  const displaySrc = localPreview || avatarUrl;

  return (
    <div className="flex items-center gap-4 sm:gap-5">
      <div
        className="relative w-16 h-16 rounded-full cursor-pointer flex-shrink-0 border-2 border-[#DCE5DF] hover:border-[#276749] transition-colors overflow-hidden"
        onClick={() => !uploading && ref.current?.click()}
      >
        {displaySrc ? (
          <img src={displaySrc} alt="avatar" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-[#E8F1EB] flex items-center justify-center text-[#276749] font-bold text-base">
            {avatarText}
          </div>
        )}
      </div>

      <input
        ref={ref}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFile}
      />

      <div className="space-y-1">
        <p className="text-[14px] font-semibold text-[#172b25]">Ảnh đại diện</p>
        <p className="text-[12.5px] text-[#68766f]">
          Hỗ trợ JPG, PNG hoặc WebP · Tối đa 5 MB
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={uploading}
          onClick={() => ref.current?.click()}
          className="mt-1"
        >
          {uploading ? "Đang tải ảnh..." : "Tải ảnh lên"}
        </Button>
      </div>
    </div>
  );
}

/* ── Section Card Component ──────────────────────────────── */
function SettingsSection({
  title,
  subtitle,
  children,
  danger,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  danger?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`overflow-hidden rounded-[19px] bg-white border flex flex-col ${
        danger ? "border-[#f2d0d0]" : "border-[#e5eee9]"
      } ${className}`}
    >
      <div
        className={`px-6 py-4 border-b ${
          danger
            ? "border-[#f2d0d0] bg-[#fff5f5]"
            : "border-[#e5eee9] bg-white"
        }`}
      >
        <h2
          className={`text-[15.5px] font-bold ${
            danger ? "text-[#C24141]" : "text-[#172b25]"
          }`}
        >
          {title}
        </h2>
        {subtitle && (
          <p className="text-[12.5px] text-[#68766f] mt-0.5">{subtitle}</p>
        )}
      </div>
      <div className="p-6 flex-1 flex flex-col">{children}</div>
    </div>
  );
}

/* ── Toast Notification ──────────────────────────────────── */
function Toast({ message, visible }: { message: string; visible: boolean }) {
  if (!visible) return null;
  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 bg-[#24312B] text-white text-[12.5px] font-medium px-4 py-3 rounded-xl border border-white/10 animate-fade-in">
      <span className="text-[#276749] bg-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold">
        ✓
      </span>
      <span>{message}</span>
    </div>
  );
}

interface SettingsPageProps {
  onNav: (view: string) => void;
  userRole: UserRole;
}

export default function SettingsPage({ onNav, userRole }: SettingsPageProps) {
  const { currentUser, updateCurrentUser, logout } = useAuth();
  const [fullName, setFullName] = useState(() => currentUser?.name || "Đặng Quang Sơn");
  const [email, setEmail] = useState(() => currentUser?.email || "son.dang@student.edu.vn");
  const [wpm, setWpm] = useState(() => String(currentUser?.targetWpm ?? 145));
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [currentPasswordError, setCurrentPasswordError] = useState<string | null>(null);
  const [newPasswordError, setNewPasswordError] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; key: number } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  function showToast(msg: string) {
    setToast({ msg, key: Date.now() });
    setTimeout(() => setToast(null), 3200);
  }

  async function handleAvatarUpload(file: File) {
    if (file.size > 5 * 1024 * 1024) {
      showToast("Kích thước ảnh vượt quá 5 MB. Vui lòng chọn ảnh nhỏ hơn.");
      return;
    }
    setUploadingAvatar(true);
    try {
      const updated = await authService.uploadAvatar(file);
      updateCurrentUser(updated);
      showToast("Đã cập nhật ảnh đại diện thành công!");
    } catch (err: any) {
      showToast(err?.message || "Không thể tải ảnh đại diện lên máy chủ.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSaveProfile() {
    if (!fullName.trim()) {
      showToast("Họ và tên không được để trống.");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      showToast("Địa chỉ email không hợp lệ.");
      return;
    }
    const parsedWpm = parseInt(wpm, 10);
    if (isNaN(parsedWpm) || parsedWpm < 60 || parsedWpm > 260) {
      showToast("Tốc độ nói mục tiêu phải từ 60 đến 260 WPM.");
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await authService.updateProfile({
        fullName,
        email,
        targetWpm: parsedWpm,
      });
      updateCurrentUser(updated);
      showToast("Đã lưu thông tin thành công!");
    } catch (err: any) {
      showToast(err?.message || "Không thể lưu thông tin. Vui lòng thử lại.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    const nextCurrentErr = !currentPassword ? "Vui lòng nhập mật khẩu hiện tại." : null;
    const nextNewErr = !newPassword
      ? "Vui lòng nhập mật khẩu mới."
      : newPassword.length < 8
      ? "Mật khẩu mới phải có độ dài tối thiểu 8 ký tự."
      : null;
    const nextConfirmErr = !confirmPassword
      ? "Vui lòng xác nhận mật khẩu mới."
      : confirmPassword !== newPassword
      ? "Mật khẩu xác nhận không khớp."
      : null;

    setCurrentPasswordError(nextCurrentErr);
    setNewPasswordError(nextNewErr);
    setConfirmPasswordError(nextConfirmErr);

    if (nextCurrentErr || nextNewErr || nextConfirmErr) return;

    setSavingPassword(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Đã cập nhật mật khẩu thành công!");
    } catch (err: any) {
      setCurrentPasswordError(err?.message || "Không thể đổi mật khẩu. Vui lòng kiểm tra lại.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleDeleteAccount() {
    setDeletingAccount(true);
    try {
      await authService.deleteAccount();
      setShowDeleteConfirm(false);
      logout();
    } catch (err: any) {
      setShowDeleteConfirm(false);
      showToast(err?.message || "Không thể xóa tài khoản. Vui lòng thử lại.");
    } finally {
      setDeletingAccount(false);
    }
  }

  return (
    <div
      className="flex h-screen overflow-hidden font-[Inter,sans-serif] text-[#172b25]"
      style={{
        background:
          "radial-gradient(ellipse at 80% 0%, #e7f7ee 0%, #f5faf7 38%, #f4faf6 75%)",
      }}
    >
      <Sidebar userRole={userRole} activeItem="settings" onNav={onNav} />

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

        {/* Header */}
        <header className="relative z-10 max-w-[1600px] w-full mx-auto px-6 sm:px-8 pt-5 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-[24px] sm:text-[26px] font-bold text-[#172b25] tracking-tight leading-tight">
                Cài đặt tài khoản
              </h1>
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#edf7f1] border border-[#d7e9de] text-[#286b50] text-[12px] font-semibold">
                Hồ sơ &amp; Bảo mật
              </span>
            </div>
            <p className="text-[13.5px] text-[#75817b] mt-0.5">
              Quản lý hồ sơ cá nhân, tốc độ nói mục tiêu và bảo mật mật khẩu
            </p>
          </div>
        </header>

        {/* Content Body — Balanced 2-Column Pastel Layout + Compact Danger Bar */}
        <div className="relative z-10 max-w-[1600px] w-full mx-auto px-6 sm:px-8 pb-6 pt-2 space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left Column (7 cols): Thông tin cá nhân */}
            <div className="lg:col-span-7 flex">
              <SettingsSection title="Thông tin cá nhân" className="w-full">
                <div className="flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-5">
                    <AvatarUpload
                      avatarText={currentUser?.avatarText || "SV"}
                      avatarUrl={currentUser?.avatarUrl}
                      uploading={uploadingAvatar}
                      onUpload={handleAvatarUpload}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div>
                        <FieldLabel>Họ và tên</FieldLabel>
                        <FormInput value={fullName} onChange={setFullName} />
                      </div>
                      <div>
                        <FieldLabel>Địa chỉ Email</FieldLabel>
                        <FormInput value={email} onChange={setEmail} type="email" />
                      </div>
                    </div>

                    <div>
                      <FieldLabel>Tốc độ nói mục tiêu</FieldLabel>
                      <FormInput
                        value={wpm}
                        onChange={setWpm}
                        type="number"
                        suffix="WPM"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-3 border-t border-[#e5eee9]">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={savingProfile}
                      onClick={handleSaveProfile}
                      className="rounded-xl bg-[#176b4b] hover:bg-[#14583e]"
                    >
                      {savingProfile ? "Đang lưu..." : "Lưu thay đổi"}
                    </Button>
                  </div>
                </div>
              </SettingsSection>
            </div>

            {/* Right Column (5 cols): Bảo mật & Mật khẩu */}
            <div className="lg:col-span-5 flex">
              <SettingsSection title="Bảo mật &amp; Mật khẩu" className="w-full">
                <form
                  className="flex-1 flex flex-col justify-between gap-4"
                  onSubmit={handleUpdatePassword}
                  noValidate
                >
                  <div className="space-y-4">
                    <div>
                      <FieldLabel>Mật khẩu hiện tại</FieldLabel>
                      <PasswordInput
                        value={currentPassword}
                        hasError={Boolean(currentPasswordError)}
                        onChange={(v) => {
                          setCurrentPassword(v);
                          if (currentPasswordError) setCurrentPasswordError(null);
                        }}
                      />
                      {currentPasswordError && (
                        <p className="text-[12px] font-medium text-[#DC2626] mt-1.5">
                          {currentPasswordError}
                        </p>
                      )}
                    </div>

                    <div>
                      <FieldLabel>Mật khẩu mới</FieldLabel>
                      <PasswordInput
                        value={newPassword}
                        hasError={Boolean(newPasswordError)}
                        onChange={(v) => {
                          setNewPassword(v);
                          if (newPasswordError) setNewPasswordError(null);
                        }}
                      />
                      {newPasswordError && (
                        <p className="text-[12px] font-medium text-[#DC2626] mt-1.5">
                          {newPasswordError}
                        </p>
                      )}
                      <PasswordStrength value={newPassword} />
                    </div>

                    <div>
                      <FieldLabel>Xác nhận mật khẩu mới</FieldLabel>
                      <PasswordInput
                        value={confirmPassword}
                        hasError={Boolean(confirmPasswordError)}
                        onChange={(v) => {
                          setConfirmPassword(v);
                          if (confirmPasswordError) setConfirmPasswordError(null);
                        }}
                      />
                      {confirmPasswordError && (
                        <p className="text-[12px] font-medium text-[#DC2626] mt-1.5">
                          {confirmPasswordError}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-end pt-3 border-t border-[#e5eee9]">
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={savingPassword}
                      className="rounded-xl bg-[#176b4b] hover:bg-[#14583e]"
                    >
                      {savingPassword ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
                    </Button>
                  </div>
                </form>
              </SettingsSection>
            </div>
          </div>

          {/* Bottom Row: Compact Danger Zone Bar */}
          <div className="rounded-[19px] bg-white border border-[#f2d0d0] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-bold text-[#C24141]">
                  Vùng nguy hiểm — Xóa vĩnh viễn tài khoản
                </h2>
              </div>
              <p className="text-[12.5px] text-[#68766f]">
                Xóa tài khoản và toàn bộ lịch sử video thuyết trình đã lưu. Hành động này không thể hoàn tác.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              {!showDeleteConfirm ? (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  className="rounded-xl"
                  onClick={() => setShowDeleteConfirm(true)}
                >
                  Xóa tài khoản
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={deletingAccount}
                    className="rounded-xl"
                    onClick={() => setShowDeleteConfirm(false)}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={deletingAccount}
                    className="rounded-xl"
                    onClick={handleDeleteAccount}
                  >
                    {deletingAccount ? "Đang xóa..." : "Xác nhận xóa"}
                  </Button>
                </>
              )}
            </div>
          </div>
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

      <Toast message={toast?.msg || ""} visible={Boolean(toast)} />
    </div>
  );
}

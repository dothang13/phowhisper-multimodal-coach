import { useState, useRef } from "react";
import Sidebar from "./Sidebar";
import { Button, Card } from "./components/common";
import { useAuth } from "./context/AuthContext";
import { authService } from "./services/authService";

/* ── Field Label ─────────────────────────────────────────── */
function FieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="block text-[11.5px] font-semibold text-[#69766F] uppercase tracking-wider mb-1.5">
      {children}
    </label>
  );
}

/* ── Standard Text Input ─────────────────────────────────── */
function FormInput({
  value,
  onChange,
  type = "text",
  readOnly,
}: {
  value: string;
  onChange?: (v: string) => void;
  type?: string;
  readOnly?: boolean;
}) {
  return (
    <input
      type={type}
      value={value}
      readOnly={readOnly}
      onChange={(e) => onChange?.(e.target.value)}
      className="w-full h-10 bg-[#F5F7F6] text-[#24312B] text-[13px] font-medium rounded-lg px-3.5 outline-none border border-[#DCE5DF] focus:border-[#276749] focus:ring-1 focus:ring-[#276749] focus:bg-white transition-all placeholder:text-[#69766F]/60"
    />
  );
}

/* ── Password Input ──────────────────────────────────────── */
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
      className={`flex items-center h-10 bg-[#F5F7F6] rounded-lg border transition-all overflow-hidden focus-within:bg-white ${
        hasError
          ? "border-[#DC2626] focus-within:border-[#DC2626] focus-within:ring-1 focus-within:ring-[#DC2626]"
          : "border-[#DCE5DF] focus-within:border-[#276749] focus-within:ring-1 focus-within:ring-[#276749]"
      }`}
    >
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="flex-1 bg-transparent text-[#24312B] text-[13px] font-medium px-3.5 outline-none"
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

/* ── Password Strength ───────────────────────────────────── */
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
  avatarText = "SA",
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
          <div className="w-full h-full bg-[#24312B] flex items-center justify-center text-white font-bold text-base">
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
        <p className="text-[13.5px] font-semibold text-[#24312B]">
          Ảnh đại diện quản trị
        </p>
        <p className="text-[11.5px] text-[#69766F]">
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

/* ── Toast ───────────────────────────────────────────────── */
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

interface AdminSettingsPageProps {
  onNav: (view: string) => void;
  onLogout: () => void;
}

export default function AdminSettingsPage({
  onNav,
  onLogout,
}: AdminSettingsPageProps) {
  const { currentUser, updateCurrentUser } = useAuth();
  const [adminName, setAdminName] = useState(() => currentUser?.name || "System Administrator");
  const [adminEmail, setAdminEmail] = useState(() => currentUser?.email || "admin@system.edu.vn");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [currentPasswordError, setCurrentPasswordError] = useState<string | null>(null);
  const [newPasswordError, setNewPasswordError] = useState<string | null>(null);
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; key: number } | null>(null);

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
      showToast("Đã cập nhật ảnh đại diện quản trị!");
    } catch (err: any) {
      showToast(err?.message || "Không thể tải ảnh đại diện lên máy chủ.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSaveAdminProfile() {
    if (!adminName.trim()) {
      showToast("Tên hiển thị không được để trống.");
      return;
    }
    if (!adminEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail.trim())) {
      showToast("Địa chỉ email không hợp lệ.");
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await authService.updateProfile({
        fullName: adminName,
        email: adminEmail,
      });
      updateCurrentUser(updated);
      showToast("Đã lưu thông tin quản trị!");
    } catch (err: any) {
      showToast(err?.message || "Không thể lưu thông tin quản trị.");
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
      showToast("Đã đổi mật khẩu quản trị thành công!");
    } catch (err: any) {
      setCurrentPasswordError(err?.message || "Mật khẩu hiện tại không chính xác.");
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="flex h-screen bg-[#F5F7F6] overflow-hidden font-[Inter,sans-serif] text-[#24312B]">
      <Sidebar userRole="admin" activeItem="settings" onNav={onNav} />

      {/* ── MAIN CONTENT ──────────────────────────────────── */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Header */}
        <header className="h-16 flex-shrink-0 bg-white border-b border-[#DCE5DF] px-6 sm:px-8 flex items-center justify-between sticky top-0 z-10">
          <div>
            <h1 className="text-[17px] font-bold text-[#24312B] tracking-tight leading-tight">
              Cài đặt quản trị viên
            </h1>
          </div>
        </header>

        {/* Content Body */}
        <div className="p-6 sm:p-8 space-y-6 max-w-2xl w-full">
          {/* Card 1: Thông tin quản trị */}
          <Card className="overflow-hidden p-0">
            <div className="px-5 sm:px-6 py-4 border-b border-[#DCE5DF] bg-white">
              <h2 className="text-[14px] font-bold text-[#24312B]">
                Thông tin quản trị viên
              </h2>
            </div>
            <div className="p-5 sm:p-6 space-y-5">
              <AvatarUpload
                avatarText={currentUser?.avatarText || "SA"}
                avatarUrl={currentUser?.avatarUrl}
                uploading={uploadingAvatar}
                onUpload={handleAvatarUpload}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <FieldLabel>Tên hiển thị</FieldLabel>
                  <FormInput value={adminName} onChange={setAdminName} />
                </div>
                <div>
                  <FieldLabel>Địa chỉ Email</FieldLabel>
                  <FormInput
                    value={adminEmail}
                    onChange={setAdminEmail}
                    type="email"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3 border-t border-[#DCE5DF]">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={savingProfile}
                  onClick={handleSaveAdminProfile}
                >
                  {savingProfile ? "Đang lưu..." : "Lưu thay đổi"}
                </Button>
              </div>
            </div>
          </Card>

          {/* Card 2: Bảo mật & Mật khẩu */}
          <Card className="overflow-hidden p-0">
            <div className="px-5 sm:px-6 py-4 border-b border-[#DCE5DF] bg-white">
              <h2 className="text-[14px] font-bold text-[#24312B]">
                Bảo mật &amp; Đổi mật khẩu
              </h2>
            </div>
            <form className="p-5 sm:p-6 space-y-4" onSubmit={handleUpdatePassword} noValidate>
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

              <div className="flex justify-end pt-3 border-t border-[#DCE5DF]">
                <Button type="submit" variant="primary" size="sm">
                  Cập nhật mật khẩu
                </Button>
              </div>
            </form>
          </Card>

          {/* Card 3: Phiên đăng nhập & Đăng xuất */}
          <Card className="overflow-hidden p-0 border-[#C24141]/30">
            <div className="px-5 sm:px-6 py-4 border-b border-[#C24141]/20 bg-[#C24141]/5">
              <h2 className="text-[14px] font-bold text-[#C24141]">
                Phiên làm việc quản trị
              </h2>
              <p className="text-[12px] text-[#69766F] mt-0.5">
                Đăng xuất khỏi quyền truy cập hệ thống trên thiết bị này
              </p>
            </div>
            <div className="p-5 sm:px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-[13px] font-semibold text-[#24312B]">
                  Đăng xuất tài khoản
                </p>
                <p className="text-[11.5px] text-[#69766F] mt-0.5">
                  Kết thúc phiên làm việc an toàn của Administrator.
                </p>
              </div>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={onLogout}
              >
                Đăng xuất
              </Button>
            </div>
          </Card>
        </div>
      </main>

      <Toast message={toast?.msg || ""} visible={Boolean(toast)} />
    </div>
  );
}

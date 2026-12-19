import { useState, useEffect } from "react";
import Sidebar from "./Sidebar";
import { User, UserStatus as Status } from "./types";
import { Button } from "./components/common";
import { adminService } from "./services";

const PAGE_SIZE = 10;

/* ── Status badge ────────────────────────────────────────── */
function StatusBadge({ status }: { status: Status }) {
  const active = status === "active";
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-semibold whitespace-nowrap ${
        active
          ? "bg-[#e3f4eb] text-[#1f7a53]"
          : "bg-[#fff0f0] text-[#C24141]"
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          active ? "bg-[#1f7a53]" : "bg-[#C24141]"
        }`}
      />
      {active ? "Hoạt động" : "Bị khóa"}
    </span>
  );
}

/* ── Toast ───────────────────────────────────────────────── */
function Toast({ message, visible }: { message: string; visible: boolean }) {
  if (!visible) return null;
  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 bg-[#172b25] text-white text-[13px] font-medium px-4 py-3 rounded-xl border border-white/10 animate-fade-in">
      <span className="text-[#176b4b] bg-[#dff3e8] rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold">
        ✓
      </span>
      <span>{message}</span>
    </div>
  );
}

/* ── Confirm Modal ───────────────────────────────────────── */
function ConfirmModal({
  user,
  action,
  onConfirm,
  onCancel,
}: {
  user: User;
  action: "ban" | "unban";
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const isBan = action === "ban";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#172b25]/40 backdrop-blur-sm"
        onClick={onCancel}
      />
      <div className="relative bg-white w-full max-w-sm rounded-[19px] border border-[#e5eee9] p-6 space-y-4 z-10">
        <h3 className="text-[16px] font-bold text-[#172b25] leading-snug">
          {isBan ? "Khóa tài khoản người dùng?" : "Mở khóa tài khoản?"}
        </h3>
        <p className="text-[13px] text-[#68766f] leading-relaxed">
          {isBan ? (
            <>
              Bạn sắp khóa tài khoản{" "}
              <span className="font-semibold text-[#172b25]">{user.name}</span>.
              Sinh viên này sẽ không thể tiếp tục đăng nhập hệ thống.
            </>
          ) : (
            <>
              Khôi phục quyền truy cập hệ thống cho sinh viên{" "}
              <span className="font-semibold text-[#172b25]">{user.name}</span>.
            </>
          )}
        </p>

        <div className="flex gap-2.5 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="flex-1 justify-center rounded-xl"
            onClick={onCancel}
          >
            Hủy
          </Button>
          <Button
            type="button"
            variant={isBan ? "danger" : "primary"}
            size="sm"
            className="flex-1 justify-center rounded-xl"
            onClick={onConfirm}
          >
            {isBan ? "Xác nhận khóa" : "Mở khóa"}
          </Button>
        </div>
      </div>
    </div>
  );
}

interface UsersPageProps {
  onNav: (view: string) => void;
}

export default function UsersPage({ onNav }: UsersPageProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [activeTotal, setActiveTotal] = useState(0);
  const [bannedTotal, setBannedTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "banned">("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; key: number } | null>(null);
  const [modal, setModal] = useState<{
    user: User;
    action: "ban" | "unban";
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    const q = search.trim() || undefined;
    Promise.all([
      adminService.getUsers({
        skip: (page - 1) * PAGE_SIZE,
        limit: PAGE_SIZE,
        search: q,
        status_filter: statusFilter,
      }),
      adminService.getUsers({ skip: 0, limit: 1, search: q, status_filter: "active" }),
      adminService.getUsers({ skip: 0, limit: 1, search: q, status_filter: "banned" }),
    ])
      .then(([res, activeRes, bannedRes]) => {
        if (mounted) {
          setUsers(
            res.items.map((it) => ({
              id: it.id,
              name: it.name,
              email: it.email,
              sessions: it.sessions_count,
              status: it.status,
              role: (it.role as any) || "student",
            }))
          );
          setTotalCount(res.total);
          setActiveTotal(activeRes.total);
          setBannedTotal(bannedRes.total);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [page, search, statusFilter]);

  function showToast(msg: string) {
    setToast({ msg, key: Date.now() });
    setTimeout(() => setToast(null), 3200);
  }

  async function handleConfirm() {
    if (!modal) return;
    const { user, action } = modal;
    const targetStatus = action === "ban" ? "banned" : "active";
    try {
      await adminService.updateUserStatus(user.id, targetStatus);
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, status: targetStatus } : u))
      );
      if (targetStatus === "banned") {
        setActiveTotal((n) => Math.max(0, n - 1));
        setBannedTotal((n) => n + 1);
      } else {
        setActiveTotal((n) => n + 1);
        setBannedTotal((n) => Math.max(0, n - 1));
      }
      showToast(
        action === "ban"
          ? `Đã khóa tài khoản ${user.name}.`
          : `Đã mở khóa tài khoản ${user.name}.`
      );
    } catch {
      showToast("Thao tác thất bại, vui lòng thử lại.");
    } finally {
      setModal(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div
      className="flex h-screen overflow-hidden font-[Inter,sans-serif] text-[#172b25]"
      style={{
        background:
          "radial-gradient(ellipse at 80% 0%, #e7f7ee 0%, #f5faf7 38%, #f4faf6 75%)",
      }}
    >
      <Sidebar userRole="admin" activeItem="users" onNav={onNav} />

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
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-[24px] sm:text-[26px] font-bold text-[#172b25] tracking-tight leading-tight">
                  Quản lý người dùng
                </h1>
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#edf7f1] border border-[#d7e9de] text-[#286b50] text-[12px] font-semibold">
                  Tổng: {totalCount} tài khoản
                </span>
              </div>
            </div>
          </header>

          {/* Stat Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                label: "Tổng kết quả phù hợp",
                value: loading ? "—" : totalCount,
                highlight: false,
              },
              {
                label: "Tài khoản bình thường",
                value: loading ? "—" : activeTotal,
                highlight: true,
              },
              {
                label: "Tạm đình chỉ truy cập",
                value: loading ? "—" : bannedTotal,
                highlight: false,
              },
            ].map(({ label, value, highlight }) => (
              <div
                key={label}
                className="bg-white border border-[#e5eee9] rounded-[19px] px-5 py-4 space-y-1"
              >
                <p className="text-[12.5px] font-medium text-[#68766f]">{label}</p>
                <p
                  className={`text-[22px] font-bold tabular-nums ${
                    highlight ? "text-[#176b4b]" : "text-[#172b25]"
                  }`}
                >
                  {value}
                </p>
              </div>
            ))}
          </section>

          {/* Search, Status Filter & Table */}
          <section className="overflow-hidden bg-white border border-[#e5eee9] rounded-[19px]">
            {/* Filter Toolbar */}
            <div className="px-6 py-4 border-b border-[#e5eee9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                {(
                  [
                    { key: "all", label: "Tất cả" },
                    { key: "active", label: "Hoạt động" },
                    { key: "banned", label: "Bị khóa" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(item.key);
                      setPage(1);
                    }}
                    className={`text-[12.5px] font-medium px-3.5 py-1.5 rounded-full border transition-all ${
                      statusFilter === item.key
                        ? "bg-[#176b4b] text-white border-[#176b4b] font-semibold"
                        : "bg-[#f5faf7] text-[#68766f] border-[#dcefe4] hover:bg-[#edf7f1]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-72">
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
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Tìm theo tên, email hoặc mã..."
                  className="w-full h-9 bg-[#f5faf7] border border-[#dcefe4] text-[13px] text-[#172b25] font-medium rounded-xl pl-9 pr-3.5 outline-none focus:border-[#176b4b] focus:ring-1 focus:ring-[#176b4b] focus:bg-white transition-all placeholder:text-[#75817b]/70"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="bg-[#f5faf7] border-b border-[#e5eee9] text-[#68766f] uppercase tracking-wider font-semibold text-[11.5px] whitespace-nowrap">
                    <th className="px-4 py-3">Mã người dùng</th>
                    <th className="px-4 py-3">Họ và tên</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Số phiên luyện</th>
                    <th className="px-4 py-3 text-center">Trạng thái</th>
                    <th className="px-4 py-3 text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5eee9]">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-[#75817b]">
                        Đang tải danh sách người dùng...
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-[#75817b]">
                        Không tìm thấy người dùng nào phù hợp.
                      </td>
                    </tr>
                  ) : (
                    users.map((user) => {
                      const isBanned = user.status === "banned";
                      return (
                        <tr
                          key={user.id}
                          className="hover:bg-[#f6fbf8] transition-colors"
                        >
                          <td className="px-4 py-3.5 font-mono text-[#68766f] whitespace-nowrap">
                            {user.id}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-[#172b25] whitespace-nowrap">
                            {user.name}
                          </td>
                          <td className="px-4 py-3.5 text-[#68766f] max-w-[190px] xl:max-w-[260px] truncate">
                            {user.email}
                          </td>
                          <td className="px-4 py-3.5 font-medium text-[#172b25] tabular-nums whitespace-nowrap">
                            {user.sessions} phiên
                          </td>
                          <td className="px-4 py-3.5 text-center whitespace-nowrap">
                            <StatusBadge status={user.status} />
                          </td>
                          <td className="px-4 py-3.5 text-center whitespace-nowrap">
                            {isBanned ? (
                              <button
                                type="button"
                                onClick={() => setModal({ user, action: "unban" })}
                                className="w-[92px] h-8 inline-flex items-center justify-center rounded-xl bg-[#176b4b] hover:bg-[#14583e] text-white text-[12.5px] font-semibold transition-colors whitespace-nowrap"
                              >
                                Mở khóa
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setModal({ user, action: "ban" })}
                                className="w-[92px] h-8 inline-flex items-center justify-center rounded-xl bg-white border border-[#dce6e0] text-[#172b25] hover:text-[#C24141] hover:border-[#f2d0d0] hover:bg-[#fff5f5] text-[12.5px] font-semibold transition-colors whitespace-nowrap"
                              >
                                Khóa
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex items-center justify-between px-6 py-3.5 border-t border-[#e5eee9] text-[12.5px] text-[#68766f] bg-white">
              <span>
                Hiển thị {users.length}/{totalCount} người dùng
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-3 rounded-xl border border-[#dce6e0] bg-white text-[#172b25] font-medium hover:bg-[#f4faf6] disabled:opacity-45"
                >
                  Trước
                </button>
                <span className="font-semibold text-[#172b25] px-1">
                  Trang {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-3 rounded-xl border border-[#dce6e0] bg-white text-[#172b25] font-medium hover:bg-[#f4faf6] disabled:opacity-45"
                >
                  Sau
                </button>
              </div>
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

      {modal && (
        <ConfirmModal
          user={modal.user}
          action={modal.action}
          onConfirm={handleConfirm}
          onCancel={() => setModal(null)}
        />
      )}

      <Toast message={toast?.msg || ""} visible={Boolean(toast)} />
    </div>
  );
}

import { apiClient, API_BASE_URL } from "./apiClient";
import { AuthUser, UserRole } from "../types";

export interface BackendUserResponse {
  id: number | string;
  email: string;
  full_name?: string | null;
  role: UserRole;
  avatar_text?: string | null;
  avatar_url?: string | null;
  target_wpm?: number | null;
  is_active: boolean;
  created_at?: string;
  access_token?: string | null;
  token_type?: string | null;
}

export interface BackendTokenResponse {
  access_token: string;
  token_type: string;
  user?: BackendUserResponse;
}

function resolveAvatarUrl(avatarUrl?: string | null): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith("http://") || avatarUrl.startsWith("https://") || avatarUrl.startsWith("data:")) {
    return avatarUrl;
  }
  const baseHost = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
  const cleanPath = avatarUrl.startsWith("/") ? avatarUrl : `/${avatarUrl}`;
  return `${baseHost}${cleanPath}`;
}

function mapBackendUser(data: BackendUserResponse): AuthUser {
  return {
    id: String(data.id),
    name: data.full_name || data.email.split("@")[0],
    email: data.email,
    role: data.role || "student",
    status: data.is_active ? "active" : "banned",
    avatarText: data.avatar_text || (data.full_name ? data.full_name.slice(0, 2).toUpperCase() : "US"),
    avatarUrl: resolveAvatarUrl(data.avatar_url),
    targetWpm: data.target_wpm ?? 145,
  };
}

export const authService = {
  /**
   * Đăng nhập người dùng bằng email và mật khẩu
   */
  async login(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
    const data = await apiClient.post<BackendTokenResponse>("/auth/login", {
      email: email.trim().toLowerCase(),
      password,
    });

    // Lưu token
    if (data.access_token) {
      localStorage.setItem("auth_token", data.access_token);
    }

    // Nếu backend trả về user trực tiếp
    if (data.user) {
      return { token: data.access_token, user: mapBackendUser(data.user) };
    }

    // Nếu không có user trong payload login, gọi tiếp /auth/me
    const me = await this.getMe();
    return { token: data.access_token, user: me };
  },

  /**
   * Đăng ký tài khoản người dùng mới
   */
  async register(
    email: string,
    password: string,
    fullName?: string,
    role: UserRole = "student"
  ): Promise<AuthUser> {
    const data = await apiClient.post<BackendUserResponse>("/auth/register", {
      email: email.trim().toLowerCase(),
      password,
      full_name: fullName,
      role,
    });

    return mapBackendUser(data);
  },

  /**
   * Lấy thông tin tài khoản hiện tại từ Token
   */
  async getMe(): Promise<AuthUser> {
    const data = await apiClient.get<BackendUserResponse>("/auth/me");
    return mapBackendUser(data);
  },

  /**
   * Cập nhật thông tin hồ sơ cá nhân (tên, email, tốc độ nói mục tiêu)
   */
  async updateProfile(payload: {
    fullName?: string;
    email?: string;
    targetWpm?: number;
  }): Promise<AuthUser> {
    const body: Record<string, unknown> = {};
    if (payload.fullName !== undefined) body.full_name = payload.fullName.trim();
    if (payload.email !== undefined) body.email = payload.email.trim().toLowerCase();
    if (payload.targetWpm !== undefined) body.target_wpm = payload.targetWpm;

    const data = await apiClient.patch<BackendUserResponse>("/auth/me", body);
    if (data.access_token) {
      localStorage.setItem("auth_token", data.access_token);
    }
    return mapBackendUser(data);
  },

  /**
   * Tải ảnh đại diện (Avatar) lên máy chủ
   */
  async uploadAvatar(file: File): Promise<AuthUser> {
    const formData = new FormData();
    formData.append("file", file, file.name);
    const data = await apiClient.post<BackendUserResponse>("/auth/me/avatar", formData);
    return mapBackendUser(data);
  },

  /**
   * Đổi mật khẩu tài khoản hiện tại
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await apiClient.post("/auth/change-password", {
      current_password: currentPassword,
      new_password: newPassword,
    });
  },

  /**
   * Xóa vĩnh viễn tài khoản hiện tại
   */
  async deleteAccount(): Promise<void> {
    await apiClient.delete("/auth/me");
  },

  /**
   * Đăng xuất và xóa sạch session
   */
  logout() {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
    localStorage.removeItem("is_auth");
    localStorage.removeItem("user_role");
  },
};

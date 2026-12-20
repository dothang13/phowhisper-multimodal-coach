# -*- coding: utf-8 -*-
r"""
Vẽ sơ đồ so sánh kiến trúc phong cách tối giản, siêu thoáng, dễ nhìn (300 DPI):
- BÊN TRÁI: PhoWhisper-small (Gốc)
- BÊN PHẢI: PhoWhisper-FAD (Tự mổ xẻ & chỉnh sửa kiến trúc - PBL6)
"""

import os
import shutil
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Circle

plt.rcParams["font.sans-serif"] = ["DejaVu Sans", "Segoe UI", "Arial"]
plt.rcParams["axes.unicode_minus"] = False

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_MAIN = os.path.join(PROJECT_ROOT, "docs", "images", "fig_phowhisper_original_vs_fad.png")
OUT_TAILIEU = r"F:\DAIHOC\Nam4-ky1\PBL6_TaiLieu\docs\figures_phowhisper\fig_phowhisper_original_vs_fad.png"


def card(
    ax, x, y, w, h, title, subtitle=None,
    bg="#FFFFFF", edge="#CBD5E1", title_color="#0F172A", sub_color="#475569",
    title_fs=11.0, sub_fs=9.0, lw=1.6, radius=0.016, ls="-", zorder=3
):
    patch = FancyBboxPatch(
        (x, y), w, h,
        boxstyle=f"round,pad=0.002,rounding_size={radius}",
        facecolor=bg, edgecolor=edge, linewidth=lw, linestyle=ls, zorder=zorder
    )
    ax.add_patch(patch)
    cx = x + w / 2
    if subtitle:
        ax.text(cx, y + h * 0.64, title, ha="center", va="center",
                color=title_color, fontsize=title_fs, fontweight="bold", zorder=zorder + 1)
        ax.text(cx, y + h * 0.30, subtitle, ha="center", va="center",
                color=sub_color, fontsize=sub_fs, fontweight="normal", zorder=zorder + 1)
    else:
        ax.text(cx, y + h / 2, title, ha="center", va="center",
                color=title_color, fontsize=title_fs, fontweight="bold", zorder=zorder + 1)
    return patch


def pill(ax, x, y, w, h, text, bg, fg, edge=None, fs=8.8, zorder=5):
    patch = FancyBboxPatch(
        (x, y), w, h,
        boxstyle="round,pad=0.001,rounding_size=0.012",
        facecolor=bg, edgecolor=edge or bg, linewidth=1.2, zorder=zorder
    )
    ax.add_patch(patch)
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center",
            color=fg, fontsize=fs, fontweight="bold", zorder=zorder + 1)


def arrow(ax, x1, y1, x2, y2, color="#64748B", lw=2.0, ls="-", style="-|>", zorder=2):
    arr = FancyArrowPatch(
        (x1, y1), (x2, y2),
        arrowstyle=style, mutation_scale=14,
        color=color, linewidth=lw, linestyle=ls, zorder=zorder
    )
    ax.add_patch(arr)


def generate_diagram():
    fig, ax = plt.subplots(figsize=(15.0, 8.0), dpi=300)
    fig.patch.set_facecolor("#FFFFFF")
    ax.set_facecolor("#FFFFFF")
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")

    # =========================================================================
    # TIÊU ĐỀ CHÍNH (SẠCH, THOÁNG, KHÔNG KHUNG NẶNG)
    # =========================================================================
    ax.text(
        0.5, 0.955,
        "SO SÁNH KIẾN TRÚC:  PHOWHISPER GỐC  vs.  PHOWHISPER-FAD (PBL6)",
        ha="center", va="center", color="#0F172A", fontsize=15.0, fontweight="bold"
    )
    ax.text(
        0.5, 0.918,
        "Mổ xẻ & can thiệp trực tiếp lõi PyTorch — Không dùng wrapper LoRA (PEFT)",
        ha="center", va="center", color="#64748B", fontsize=10.5
    )

    # =========================================================================
    # HAI VÙNG NỀN PASTEL NHẸ (KHÔNG VIỀN DÀY RỐI MẮT)
    # =========================================================================
    # Vùng Trái
    ax.add_patch(FancyBboxPatch(
        (0.03, 0.11), 0.37, 0.77,
        boxstyle="round,pad=0.002,rounding_size=0.022",
        facecolor="#F8FAFC", edgecolor="#E2E8F0", linewidth=1.4, zorder=1
    ))
    ax.text(0.215, 0.845, "PHOWHISPER-SMALL GỐC", ha="center", va="center",
            color="#334155", fontsize=12.0, fontweight="bold", zorder=3)

    # Vùng Phải
    ax.add_patch(FancyBboxPatch(
        (0.47, 0.11), 0.50, 0.77,
        boxstyle="round,pad=0.002,rounding_size=0.022",
        facecolor="#F4F8FF", edgecolor="#BFDBFE", linewidth=1.6, zorder=1
    ))
    ax.text(0.72, 0.845, "PHOWHISPER-FAD (TỰ CẢI TIẾN)", ha="center", va="center",
            color="#1D4ED8", fontsize=12.0, fontweight="bold", zorder=3)

    # Mũi tên chuyển đổi ở giữa
    arrow(ax, 0.412, 0.50, 0.458, 0.50, color="#F59E0B", lw=3.2, zorder=4)
    ax.text(0.435, 0.545, "Cải tiến", ha="center", va="center",
            color="#D97706", fontsize=9.8, fontweight="bold")

    # =========================================================================
    # BÊN TRÁI: PHOWHISPER GỐC (5 KHỐI CỰC THOÁNG)
    # =========================================================================
    lx, lw_b = 0.065, 0.30
    lc = lx + lw_b / 2

    # 1. Input
    card(ax, lx, 0.735, lw_b, 0.072,
         "Log-Mel Spectrogram", "Đầu vào 80 kênh âm thanh",
         bg="#FFFFFF", edge="#CBD5E1")
    arrow(ax, lc, 0.735, lc, 0.692)

    # 2. Encoder
    card(ax, lx, 0.595, lw_b, 0.095,
         "12 Encoder Layers", "Pre-trained 844h tiếng Việt sạch",
         bg="#E2E8F0", edge="#94A3B8", title_color="#1E293B")

    # 3. Điểm nghẽn (nối thẳng)
    arrow(ax, lc, 0.595, lc, 0.455, color="#EF4444", lw=2.0, ls="--", zorder=2)
    pill(ax, lx + 0.03, 0.505, lw_b - 0.06, 0.042,
         "Nối thẳng • Không lọc từ đệm",
         bg="#FEF2F2", fg="#DC2626", edge="#FCA5A5", fs=8.8)

    # 4. Decoder
    card(ax, lx, 0.360, lw_b, 0.095,
         "12 Decoder Layers", "Tự động bỏ qua 'ờ, à, ừm'",
         bg="#E2E8F0", edge="#94A3B8", title_color="#1E293B")
    arrow(ax, lc, 0.360, lc, 0.312)

    # 5. Loss
    card(ax, lx, 0.230, lw_b, 0.080,
         "Uniform Cross-Entropy Loss", "Đơn nhiệm • Phạt đều mọi từ",
         bg="#FFFFFF", edge="#CBD5E1")

    # Kết quả đáy trái (1 pill gọn)
    pill(ax, lx + 0.015, 0.140, lw_b - 0.03, 0.052,
         "Hạn chế: Xóa 81% từ đệm  (F1 = 31.25%)",
         bg="#FEE2E2", fg="#991B1B", edge="#EF4444", fs=9.2)

    # =========================================================================
    # BÊN PHẢI: PHOWHISPER-FAD (LÀM NỔI BẬT SỬA / THÊM / XÓA)
    # =========================================================================
    rx, rw = 0.50, 0.285
    rc = rx + rw / 2

    # Nhãn XÓA gọn ở khoảng trống góc trên phải (thẳng cột với Aux Head)
    card(ax, 0.808, 0.735, 0.145, 0.072,
         "✕ Loại bỏ", "LoRA & Uniform Loss",
         bg="#FEF2F2", edge="#FCA5A5", title_color="#DC2626", sub_color="#B91C1C",
         title_fs=9.8, sub_fs=8.0, lw=1.4, ls="--")

    # 1. Input
    card(ax, rx, 0.735, rw, 0.072,
         "Log-Mel + SpecAugment", "DUT-Speech + 600 mẫu VIVOS",
         bg="#FFFFFF", edge="#93C5FD", title_color="#1E3A8A")
    arrow(ax, rc, 0.735, rc, 0.695, color="#3B82F6")

    # 2. Encoder tách 2 tầng rõ rệt (Giữ nguyên + Mở khóa)
    card(ax, rx, 0.642, rw, 0.050,
         "Encoder Layers 0–9  (Đóng băng)",
         bg="#E2E8F0", edge="#94A3B8", title_color="#475569", title_fs=9.6, radius=0.012)
    card(ax, rx, 0.585, rw, 0.052,
         "Encoder Layers 10–11  (Train lại)",
         bg="#FFEDD5", edge="#EA580C", title_color="#9A3412", title_fs=9.8, lw=2.0, radius=0.012)
    arrow(ax, rc, 0.585, rc, 0.548, color="#EA580C", lw=2.2)

    # 3. ★ THÊM MỚI 1: AHG-Block (Vàng nổi bật)
    card(ax, rx, 0.460, rw, 0.086,
         "+ AHG-Block (Tự code)", "Conv1D (k=3, 7) + Zero-Init Gate",
         bg="#FEF3C7", edge="#D97706", title_color="#92400E", sub_color="#B45309",
         title_fs=11.0, sub_fs=9.0, lw=2.4)
    arrow(ax, rc, 0.460, rc, 0.425, color="#D97706", lw=2.2)

    # ★ THÊM MỚI 2: Aux Filler Head (Tím nổi bật bên phải)
    ax_x, ax_w = 0.808, 0.145
    arrow(ax, rx + rw, 0.503, ax_x, 0.503, color="#7C3AED", lw=2.2, zorder=4)
    card(ax, ax_x, 0.460, ax_w, 0.086,
         "+ Aux Head", "Phân loại từ đệm",
         bg="#F3E8FF", edge="#7C3AED", title_color="#5B21B6", sub_color="#6D28D9",
         title_fs=10.2, sub_fs=8.6, lw=2.2)

    # Đường nối nhánh phụ xuống Loss (sạch, vuông góc)
    ax.plot([ax_x + ax_w / 2, ax_x + ax_w / 2], [0.460, 0.249],
            color="#7C3AED", lw=1.8, linestyle="--", zorder=2)
    arrow(ax, ax_x + ax_w / 2, 0.249, rx + rw, 0.249,
          color="#7C3AED", lw=2.0, ls="--", zorder=4)
    ax.text(ax_x + ax_w / 2, 0.355, "+ 0.25 · L_Aux", ha="center", va="center",
            color="#6D28D9", fontsize=8.8, fontweight="bold",
            bbox=dict(boxstyle="round,pad=0.28", facecolor="#FAF5FF", edgecolor="#DDD6FE", lw=1.0),
            zorder=5)

    # 4. Decoder tách 2 tầng rõ rệt
    card(ax, rx, 0.372, rw, 0.050,
         "Decoder Layers 0–9  (Đóng băng)",
         bg="#E2E8F0", edge="#94A3B8", title_color="#475569", title_fs=9.6, radius=0.012)
    card(ax, rx, 0.315, rw, 0.052,
         "Decoder Layers 10–11  (Train lại)",
         bg="#FFEDD5", edge="#EA580C", title_color="#9A3412", title_fs=9.8, lw=2.0, radius=0.012)
    arrow(ax, rc, 0.315, rc, 0.283, color="#059669", lw=2.2)

    # 5. ★ SỬA LOSS
    card(ax, rx, 0.215, rw, 0.068,
         "Joint Multi-Task + Dual-Focus Loss", "Phạt mạnh bỏ sót từ đệm & thuật ngữ",
         bg="#ECFDF5", edge="#059669", title_color="#065F46", sub_color="#047857",
         title_fs=10.0, sub_fs=8.5, lw=2.2)

    # Kết quả đáy phải (1 pill gọn)
    pill(ax, rx, 0.135, 0.453, 0.052,
         "Mục tiêu: Giữ nguyên từ đệm  |  Filler F1 ~93%  |  Word Acc ~91%",
         bg="#DCFCE7", fg="#14532D", edge="#16A34A", fs=9.2)

    # =========================================================================
    # CHÚ GIẢI MÀU (LEGEND) SIÊU GỌN Ở DƯỚI CÙNG
    # =========================================================================
    legend_items = [
        (0.08, "#CBD5E1", "#64748B", "Giữ nguyên (Đóng băng)"),
        (0.31, "#FFEDD5", "#EA580C", "Mở khóa train lại (LR 2e-5)"),
        (0.57, "#FEF3C7", "#D97706", "Khối tự code thêm mới (LR 3e-4)"),
        (0.84, "#FEE2E2", "#DC2626", "Xóa / Loại bỏ"),
    ]
    for lx_i, bg_c, ed_c, label in legend_items:
        ax.add_patch(FancyBboxPatch(
            (lx_i, 0.042), 0.022, 0.028,
            boxstyle="round,pad=0.001,rounding_size=0.006",
            facecolor=bg_c, edgecolor=ed_c, linewidth=1.6
        ))
        ax.text(lx_i + 0.030, 0.056, label, ha="left", va="center",
                color="#334155", fontsize=9.5, fontweight="bold")

    os.makedirs(os.path.dirname(OUT_MAIN), exist_ok=True)
    plt.savefig(OUT_MAIN, dpi=300, bbox_inches="tight", pad_inches=0.18, facecolor="#FFFFFF")
    plt.close(fig)
    print(f"[SUCCESS] Đã xuất sơ đồ tối giản 300 DPI tại: {OUT_MAIN}")

    if os.path.isdir(os.path.dirname(OUT_TAILIEU)):
        shutil.copy2(OUT_MAIN, OUT_TAILIEU)
        print(f"[SUCCESS] Đã đồng bộ bản sao tại: {OUT_TAILIEU}")


if __name__ == "__main__":
    generate_diagram()

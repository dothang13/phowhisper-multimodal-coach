# -*- coding: utf-8 -*-
"""
=============================================================================
 KIỂM KÊ TÀI NGUYÊN & KHÓA SPLIT CẤP NGƯỜI NÓI (AUDIT & SPEAKER SPLIT)
 Đề tài: Nền tảng Đánh giá Kỹ năng Thuyết trình Tự động Đa Phương thức (PBL6)
 AI & Data Lead: Nguyễn Đỗ Thắng
 
 Thực hiện Mục 2.1, 7.1, 7.3 và Phụ lục B (audit_assets.py + make_speaker_split.py)
 trong Kế hoạch triển khai AI PBL6:
 1. Kiểm kê toàn bộ video, audio, bảng nhãn, trọng số hiện có kèm checksum.
 2. Phát hiện và gắn cờ các mẫu vi phạm phạm vi SRS (như HB_001 tiếng Anh dài 1250s).
 3. Khóa danh sách speaker_group_id (gom các video trùng source_url) và tạo split
    (train / dev / test) không rò rỉ người nói cho cả bộ video thuyết trình
    (DUT-PresCorpus) và bộ thu âm (DUT-Speech).
 4. Dọn dẹp các thư mục tạm (temp_eval, temp_live_*) trong data/processed/.
=============================================================================
"""

import os
import sys
import json
import shutil
import hashlib
import pandas as pd

if sys.stdout.encoding and sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
MANIFEST_DIR = os.path.join(PROJECT_ROOT, "data", "manifests")
os.makedirs(MANIFEST_DIR, exist_ok=True)


def short_sha256(path):
    if not os.path.exists(path) or os.path.isdir(path):
        return None
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()[:16]


def clean_temp_directories():
    temp_dirs = [
        os.path.join(PROJECT_ROOT, "data", "processed", "temp_eval"),
        os.path.join(PROJECT_ROOT, "data", "processed", "temp_live_recording"),
        os.path.join(PROJECT_ROOT, "data", "processed", "temp_live_speech"),
    ]
    cleaned = []
    for d in temp_dirs:
        if os.path.exists(d):
            try:
                shutil.rmtree(d)
                cleaned.append(os.path.relpath(d, PROJECT_ROOT))
            except Exception:
                pass
    dup_script = os.path.join(SCRIPT_DIR, "generate_colab_notebook.py")
    if os.path.exists(dup_script):
        try:
            os.remove(dup_script)
            cleaned.append("scripts/generate_colab_notebook.py (bản trùng lặp cũ)")
        except Exception:
            pass
    return cleaned


def build_presentation_manifest_and_split():
    meta_path = os.path.join(PROJECT_ROOT, "data", "metadata.csv")
    if not os.path.exists(meta_path):
        return []

    df_meta = pd.read_csv(meta_path)
    # Chuẩn hóa 3 bối cảnh chính thức của dự án: do_an, hung_bien, pitching
    valid_contexts = {"do_an", "hung_bien", "pitching"}

    manifest_rows = []
    # 1. Đọc thông tin từng video và gắn speaker_group_id (ưu tiên cột speaker_group_id trong metadata.csv)
    for idx, row in df_meta.iterrows():
        vid_id = str(row["video_id"]).strip().upper()
        ctx_raw = str(row["context"]).strip().lower()
        ctx_std = ctx_raw if ctx_raw in valid_contexts else "do_an"
        fname = str(row["filename"]).strip()
        dur_sec = float(row.get("duration_sec", 180.0))
        topic = str(row.get("topic", ""))

        raw_grp = row.get("speaker_group_id", "")
        if pd.isna(raw_grp) or not str(raw_grp).strip():
            speaker_group_id = f"spk_pres_{vid_id.lower()}"
        else:
            speaker_group_id = str(raw_grp).strip()

        rel_video_path = os.path.join("data", "raw", "DUT-PresCorpus", ctx_std, fname)
        abs_video_path = os.path.join(PROJECT_ROOT, rel_video_path)
        abs_wav_path = os.path.join(PROJECT_ROOT, "data", "processed", "audio_16k", f"{vid_id}.wav")

        # Kiểm tra điều kiện hợp lệ (tiếng Việt, loại trừ HB_001 tiếng Anh dài 1250s)
        qc_flags = []
        qc_status = "accepted"
        if vid_id == "HB_001" or "Brené Brown" in topic or dur_sec > 360.0:
            qc_flags.append("OUT_OF_SCOPE_LANGUAGE_OR_DURATION")
            qc_status = "excluded_out_of_scope"
        elif dur_sec > 240.0:
            qc_flags.append("DURATION_LONG_OVER_240S")

        manifest_rows.append({
            "recording_id": vid_id,
            "speaker_id": speaker_group_id,
            "speaker_group_id": speaker_group_id,
            "session_id": f"ses_{vid_id.lower()}",
            "context": ctx_std,
            "take_type": "real_corpus",
            "relative_path": rel_video_path.replace("\\", "/"),
            "video_exists": os.path.exists(abs_video_path),
            "audio_16k_exists": os.path.exists(abs_wav_path),
            "sha256_short": short_sha256(abs_video_path) or short_sha256(abs_wav_path),
            "duration_sec": dur_sec,
            "split": "excluded" if qc_status != "accepted" else "train",
            "split_version": "speaker_group_split_v2",
            "parent_id": None,
            "qc_status": qc_status,
            "qc_flags": ";".join(qc_flags) if qc_flags else "OK"
        })

    # 2. Chia split (train / dev / test) theo cấp speaker_group_id trong từng bối cảnh
    #    Đảm bảo các video cùng source_url / speaker_group_id luôn nằm chung một split!
    for ctx_std in sorted(valid_contexts):
        ctx_groups = []
        seen_groups = set()
        for r in manifest_rows:
            if r["context"] == ctx_std and r["qc_status"] == "accepted":
                g = r["speaker_group_id"]
                if g not in seen_groups:
                    seen_groups.add(g)
                    ctx_groups.append(g)

        n_g = len(ctx_groups)
        if n_g >= 3:
            n_test = max(1, round(n_g * 0.15))
            n_dev = max(1, round(n_g * 0.15))
            # Chọn các nhóm phân bố đều theo chỉ số để tránh thiên lệch thứ tự
            test_indices = {i for i in range(n_g) if (i + 1) * n_test // n_g > i * n_test // n_g}
            remaining = [i for i in range(n_g) if i not in test_indices]
            dev_indices = {remaining[j] for j in range(len(remaining)) if (j + 1) * n_dev // len(remaining) > j * n_dev // len(remaining)}

            group_split_map = {}
            for idx_g, g in enumerate(ctx_groups):
                if idx_g in test_indices:
                    group_split_map[g] = "test"
                elif idx_g in dev_indices:
                    group_split_map[g] = "dev"
                else:
                    group_split_map[g] = "train"

            for r in manifest_rows:
                if r["context"] == ctx_std and r["qc_status"] == "accepted":
                    r["split"] = group_split_map[r["speaker_group_id"]]

    df_manifest = pd.DataFrame(manifest_rows)
    out_csv = os.path.join(MANIFEST_DIR, "presentation_corpus_manifest.csv")
    df_manifest.to_csv(out_csv, index=False, encoding="utf-8-sig")

    out_json = os.path.join(MANIFEST_DIR, "presentation_corpus_manifest.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(manifest_rows, f, ensure_ascii=False, indent=2)

    return manifest_rows


def audit_weights_and_artifacts():
    adapter_cfg_path = os.path.join(PROJECT_ROOT, "weights", "whisper_lora_vietnamese", "adapter_config.json")
    lora_base = "unknown"
    lora_r = None
    if os.path.exists(adapter_cfg_path):
        with open(adapter_cfg_path, "r", encoding="utf-8") as f:
            cfg = json.load(f)
            lora_base = cfg.get("base_model_name_or_path", "unknown")
            lora_r = cfg.get("r")

    return {
        "whisper_lora_adapter": {
            "path": "weights/whisper_lora_vietnamese/adapter_model.safetensors",
            "exists": os.path.exists(os.path.join(PROJECT_ROOT, "weights", "whisper_lora_vietnamese", "adapter_model.safetensors")),
            "current_base_model_in_config": lora_base,
            "lora_rank": lora_r,
            "audit_note": (
                "CẢNH BÁO: Trọng số hiện tại đang gắn với 'openai/whisper-small'. "
                "Cần chạy lại Notebook Colab/train_whisper_lora.py để cập nhật sang 'vinai/PhoWhisper-small'!"
                if lora_base != "vinai/PhoWhisper-small"
                else "Chuẩn: Đã khớp với vinai/PhoWhisper-small."
            )
        },
        "face_landmarker": {
            "path": "weights/face_landmarker.task",
            "exists": os.path.exists(os.path.join(PROJECT_ROOT, "weights", "face_landmarker.task")),
            "sha256_short": short_sha256(os.path.join(PROJECT_ROOT, "weights", "face_landmarker.task"))
        }
    }


def main():
    print("=" * 80)
    print("   KIỂM KÊ TÀI NGUYÊN & KHÓA SPEAKER SPLIT (THEO KẾ HOẠCH TRIỂN KHAI AI)")
    print("=" * 80)

    cleaned = clean_temp_directories()
    if cleaned:
        print(f"[+] Đã dọn dẹp các thư mục/file rác tạm thời: {', '.join(cleaned)}")

    pres_manifest = build_presentation_manifest_and_split()
    df_pres = pd.DataFrame(pres_manifest)
    print(f"[+] Đã tạo Manifest cho bộ video thuyết trình ({len(df_pres)} video):")
    for st, grp in df_pres.groupby("split"):
        print(f"    • Split [{st.upper():<8}]: {len(grp):2d} video ({grp['speaker_group_id'].nunique()} speaker_groups)")

    # Gọi chuẩn hóa & chia tập cho DUT-Speech
    from prepare_dut_speech_dataset import process_dataset
    process_dataset()

    weights_audit = audit_weights_and_artifacts()
    audit_report_path = os.path.join(MANIFEST_DIR, "audit_inventory_report.json")
    with open(audit_report_path, "w", encoding="utf-8") as f:
        json.dump({
            "cleaned_temp_items": cleaned,
            "presentation_corpus_total": len(pres_manifest),
            "unique_speaker_groups": int(df_pres["speaker_group_id"].nunique()),
            "presentation_splits": df_pres["split"].value_counts().to_dict(),
            "weights_audit": weights_audit
        }, f, ensure_ascii=False, indent=2)

    print(f"\n[OK] Đã xuất báo cáo kiểm kê toàn diện tại: {audit_report_path}")
    print(f"     -> Trạng thái Whisper LoRA: {weights_audit['whisper_lora_adapter']['audit_note']}")


if __name__ == "__main__":
    main()


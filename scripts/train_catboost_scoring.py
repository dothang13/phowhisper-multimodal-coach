# -*- coding: utf-8 -*-
"""
=============================================================================
 BƯỚC 2: HUẤN LUYỆN & ĐÁNH GIÁ MÔ HÌNH CHẤM ĐIỂM ĐA PHƯƠNG THỨC (B0 -> B4)
 Đề tài: Nền tảng Đánh giá Kỹ năng Thuyết trình Tự động Đa Phương thức & Đa Bối cảnh
 Học phần: PBL6 - Khoa CNTT, Trường Đại học Bách Khoa - ĐHĐN
 AI & Data Lead: Nguyễn Đỗ Thắng

 Đã nâng cấp toàn diện theo Ke_hoach_trien_khai_AI_PBL6.docx (Mục 2.3, 7.4, 7.5, 11.4, 11.5):
 1. Tuyệt đối KHÔNG rò rỉ dữ liệu người nói (Speaker-disjoint GroupKFold):
    - Phân nhóm theo speaker_id (parent_id).
    - Nếu dùng dữ liệu tăng cường (Augmentation), chỉ sinh BÊN TRONG tập Train của từng Fold;
      tập Validation luôn chỉ gồm các video thực tế của người nói chưa từng xuất hiện trong Train!
 2. So sánh đầy đủ 5 mốc chuẩn (Baselines B0 -> B4) trên dữ liệu thực tế:
    - B0: Median Baseline (Dự đoán trung vị tập train)
    - B1: Hàm điểm quy tắc SRS v1.1 (score_mapping_v1)
    - B2: Ridge Regression (Core Features ổn định + StandardScaler)
    - B3: CatBoost nông (depth=3, l2_leaf_reg=10) trên Core Features
    - B4: CatBoost trên bộ đặc trưng mở rộng 123D
 3. Xuất bảng đối chiếu thực nghiệm trung thực vào weights/catboost_scoring/model_metadata_123d.json
    và sinh báo cáo giải thích SHAP XAI cho từng video.
=============================================================================
"""

import os
import sys
import json
import time
import shutil
import numpy as np
import pandas as pd
from sklearn.model_selection import GroupKFold
try:
    from sklearn.model_selection import StratifiedGroupKFold
except ImportError:
    StratifiedGroupKFold = None
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
from scipy.stats import spearmanr
from catboost import CatBoostRegressor, Pool
import shap

if sys.stdout.encoding and sys.stdout.encoding.lower() != 'utf-8':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(CURRENT_DIR)
TAILIEU_ROOT = os.path.join(os.path.dirname(PROJECT_ROOT), "PBL6_TaiLieu")

if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from extract_multimodal_features import compute_scientific_rubric_scores, compute_srs_v1_1_scores

FEATURES_DIR = os.path.join(PROJECT_ROOT, "data", "features")
XAI_REPORTS_DIR = os.path.join(PROJECT_ROOT, "data", "processed", "xai_reports")
CATBOOST_WEIGHTS_DIR = os.path.join(PROJECT_ROOT, "weights", "catboost_scoring")

RUBRIC_TARGET_COLS = [
    'eye_contact_score',
    'head_posture_score',
    'facial_expression_score',
    'speech_rate_score',
    'filler_control_score',
]

TARGET_COLS = RUBRIC_TARGET_COLS + ['overall_score']

CONTEXT_WEIGHTS_MAP = {
    'do_an':     (0.25, 0.20, 0.10, 0.25, 0.20),
    'hung_bien': (0.20, 0.15, 0.20, 0.25, 0.20),
    'pitching':  (0.25, 0.15, 0.25, 0.20, 0.15),
}

CONTEXT_NORM_PARAMS = {
    'do_an':     {'tau_eye': 0.55, 'mu_wpm': 122.0, 'sigma_wpm': 22.0, 'smile_mode': 'calm', 'smile_target': 0.22, 'f0_weight': 0.8},
    'hung_bien': {'tau_eye': 0.48, 'mu_wpm': 132.0, 'sigma_wpm': 28.0, 'smile_mode': 'expressive', 'smile_target': 0.30, 'f0_weight': 1.2},
    'pitching':  {'tau_eye': 0.52, 'mu_wpm': 145.0, 'sigma_wpm': 25.0, 'smile_mode': 'expressive', 'smile_target': 0.30, 'f0_weight': 1.1},
}

# Bộ đặc trưng lõi (Core Features ~25 cột ổn định nhất ánh xạ từ 123D theo Mục 11.3 Kế hoạch)
CORE_FEATURE_COLS = [
    'ctx_01_do_an', 'ctx_02_hung_bien', 'ctx_03_pitching',
    'vis_01_face_presence_ratio', 'vis_02_eye_contact_ratio',
    'vis_15_head_deviation_mean', 'vis_16_head_deviation_std',
    'vis_17_posture_violation_ratio', 'vis_18_head_jitter_yaw',
    'vis_19_head_jitter_pitch', 'vis_29_gaze_deviation_ratio',
    'vis_10_smile_active_ratio', 'vis_53_framing_sway_x_std',
    'vis_55_facial_energy_index',
    'aud_01_wpm_speech_rate', 'aud_02_articulation_rate_wpm',
    'aud_03_pause_duration_ratio', 'aud_04_dead_air_ratio',
    'aud_05_filler_words_per_min', 'aud_08_f0_std_hz',
    'aud_18_f0_p50_hz', 'aud_21_f0_iqr_hz',
    'aud_24_voiced_fraction', 'aud_31_rms_dynamic_range_db',
    'aud_32_pause_count_per_min'
]

CONTEXT_INTERACTION_COLS = [
    'ctx_rel_eye_delta',
    'ctx_rel_wpm_abs_z',
    'ctx_rel_smile_align',
    'ctx_rel_f0_expressive',
]

CATEGORICAL_FEATURE_COLS = ['presentation_context']
SCORING_FEATURE_COLS = CATEGORICAL_FEATURE_COLS + CORE_FEATURE_COLS + CONTEXT_INTERACTION_COLS
NON_ACTIONABLE_SHAP_FEATURES = {'presentation_context', 'ctx_01_do_an', 'ctx_02_hung_bien', 'ctx_03_pitching'}

MONOTONE_CONSTRAINTS_MAP = {
    'eye_contact_score': {
        'vis_02_eye_contact_ratio': 1,
        'ctx_rel_eye_delta': 1,
        'vis_29_gaze_deviation_ratio': -1,
    },
    'head_posture_score': {
        'vis_17_posture_violation_ratio': -1,
        'vis_15_head_deviation_mean': -1,
        'vis_18_head_jitter_yaw': -1,
        'vis_19_head_jitter_pitch': -1,
    },
    'facial_expression_score': {
        'ctx_rel_smile_align': 1,
        'vis_55_facial_energy_index': 1,
    },
    'speech_rate_score': {
        'ctx_rel_wpm_abs_z': -1,
        'aud_04_dead_air_ratio': -1,
        'aud_08_f0_std_hz': 1,
    },
    'filler_control_score': {
        'aud_05_filler_words_per_min': -1,
    },
}

FEATURE_DESCRIPTIONS_VI = {
    'presentation_context': 'Bối cảnh thuyết trình được chọn',
    'ctx_01_do_an': 'Bối cảnh Thuyết trình Đồ án & Học thuật',
    'ctx_02_hung_bien': 'Bối cảnh Hùng biện & Tranh biện Công chúng',
    'ctx_03_pitching': 'Bối cảnh Pitching Gọi vốn Khởi nghiệp',
    'ctx_rel_eye_delta': 'Độ lệch tỷ lệ giao tiếp ánh mắt so với ngưỡng bối cảnh',
    'ctx_rel_wpm_abs_z': 'Độ lệch tốc độ nói (WPM) so với chuẩn lý tưởng của bối cảnh',
    'ctx_rel_smile_align': 'Mức độ phù hợp biểu cảm nụ cười (AU12) với bối cảnh',
    'ctx_rel_f0_expressive': 'Chỉ số biểu cảm ngữ điệu F0 hiệu chỉnh theo bối cảnh',
    'vis_01_face_presence_ratio': 'Tỷ lệ thời lượng phát hiện khuôn mặt hợp lệ',
    'vis_02_eye_contact_ratio': 'Tỷ lệ duy trì giao tiếp ánh mắt với camera',
    'vis_29_gaze_deviation_ratio': 'Tỷ lệ thời gian nhìn lệch khỏi vùng trung tâm',
    'vis_15_head_deviation_mean': 'Độ lệch góc tư thế đầu trung bình (Yaw/Pitch/Roll)',
    'vis_16_head_deviation_std': 'Độ biến thiên góc lệch tư thế đầu',
    'vis_17_posture_violation_ratio': 'Tỷ lệ thời gian nghiêng/cúi đầu vượt ngưỡng 15°',
    'vis_18_head_jitter_yaw': 'Độ rung lắc góc xoay ngang đầu (Yaw Jitter)',
    'vis_19_head_jitter_pitch': 'Độ rung lắc góc cúi/ngẩng đầu (Pitch Jitter)',
    'vis_10_smile_active_ratio': 'Tần suất biểu cảm nụ cười tích cực (Action Unit AU12)',
    'vis_53_framing_sway_x_std': 'Độ dao động vị trí khung hình theo phương ngang',
    'vis_55_facial_energy_index': 'Chỉ số năng lượng biểu cảm cơ mặt tổng hợp',
    'vis_21_blink_rate_per_min': 'Tần số chớp mắt mỗi phút (Blink Rate)',
    'aud_01_wpm_speech_rate': 'Tốc độ nói trung bình (Words Per Minute - WPM)',
    'aud_02_articulation_rate_wpm': 'Tốc độ phát âm thực tế trên vùng có tiếng nói (WPM)',
    'aud_03_pause_duration_ratio': 'Tỷ lệ thời gian ngắt nghỉ / khoảng lặng',
    'aud_04_dead_air_ratio': 'Tỷ lệ khoảng lặng chết (> 2.5 giây)',
    'aud_05_filler_words_per_min': 'Tần suất phát âm từ đệm (ờ, à, ừm) mỗi phút',
    'aud_08_f0_std_hz': 'Độ biến thiên ngữ điệu giọng nói (Pitch F0 SD)',
    'aud_09_jitter_local_pct': 'Độ rung bất ổn chu kỳ thanh quản (Jitter)',
    'aud_10_shimmer_local_pct': 'Độ biến thiên biên độ âm lượng (Shimmer)',
    'aud_11_hnr_mean_db': 'Tỷ lệ hài âm trên nhiễu (Harmonics-to-Noise Ratio)',
    'aud_18_f0_p50_hz': 'Cao độ giọng nói trung vị (F0 Median Hz)',
    'aud_21_f0_iqr_hz': 'Khoảng biến thiên ngữ điệu tứ phân vị (F0 IQR Hz)',
    'aud_24_voiced_fraction': 'Tỷ lệ thời lượng tiếng nói hữu thanh',
    'aud_31_rms_dynamic_range_db': 'Dải động năng lượng âm lượng giọng nói (dB)',
    'aud_32_pause_count_per_min': 'Số lần ngắt nghỉ nội bộ mỗi phút',
}


def build_context_feature_dataframe(df_or_dict, override_context=None):
    """
    Chuẩn hóa ma trận đặc trưng đầu vào cho mô hình CatBoost Đa Bối Cảnh (30D):
    bao gồm biến phân loại `presentation_context`, các đặc trưng lõi ổn định,
    và các biến tương tác/độ lệch theo chuẩn từng bối cảnh (`do_an`, `hung_bien`, `pitching`).
    """
    if isinstance(df_or_dict, dict):
        df = pd.DataFrame([df_or_dict])
    else:
        df = df_or_dict.copy().reset_index(drop=True)

    if override_context is not None:
        df['presentation_context'] = str(override_context).strip().lower()
    elif 'presentation_context' not in df.columns:
        df['presentation_context'] = 'do_an'

    df['presentation_context'] = df['presentation_context'].astype(str).str.strip().str.lower()
    df['ctx_01_do_an'] = (df['presentation_context'] == 'do_an').astype(float)
    df['ctx_02_hung_bien'] = (df['presentation_context'] == 'hung_bien').astype(float)
    df['ctx_03_pitching'] = (df['presentation_context'] == 'pitching').astype(float)

    rel_eye, rel_wpm_z, rel_smile, rel_f0 = [], [], [], []
    for _, r in df.iterrows():
        ctx = str(r['presentation_context'])
        p = CONTEXT_NORM_PARAMS.get(ctx, CONTEXT_NORM_PARAMS['do_an'])
        eye_val = float(r.get('vis_02_eye_contact_ratio', 0.0))
        wpm_val = float(r.get('aud_01_wpm_speech_rate', p['mu_wpm']))
        smile_val = float(r.get('vis_10_smile_active_ratio', 0.0))
        f0_sd = float(r.get('aud_08_f0_std_hz', 0.0))

        rel_eye.append(eye_val - p['tau_eye'])
        rel_wpm_z.append(abs(wpm_val - p['mu_wpm']) / p['sigma_wpm'])
        if p['smile_mode'] == 'calm':
            rel_smile.append(-abs(smile_val - p['smile_target']))
        else:
            rel_smile.append(smile_val)
        rel_f0.append(f0_sd * p['f0_weight'])

    df['ctx_rel_eye_delta'] = rel_eye
    df['ctx_rel_wpm_abs_z'] = rel_wpm_z
    df['ctx_rel_smile_align'] = rel_smile
    df['ctx_rel_f0_expressive'] = rel_f0

    return df[SCORING_FEATURE_COLS].copy()


def compute_context_sample_weights(contexts):
    """Cân bằng trọng số huấn luyện giữa 3 bối cảnh (do_an, hung_bien, pitching)."""
    s = pd.Series([str(c).strip().lower() for c in contexts])
    counts = s.value_counts().to_dict()
    n_total = float(len(s))
    n_classes = max(len(counts), 1)
    weights = s.map(lambda c: np.clip(n_total / (n_classes * max(counts.get(c, 1), 1)), 0.5, 2.5))
    return weights.to_numpy(dtype=np.float64)


def build_catboost_regressor_for_target(target, depth=4, iterations=350):
    """Khởi tạo CatBoostRegressor có gắn monotone_constraints chuẩn khoa học cho từng tiêu chí."""
    c_map = MONOTONE_CONSTRAINTS_MAP.get(target, {})
    mono_vec = [int(c_map.get(col, 0)) for col in SCORING_FEATURE_COLS]
    return CatBoostRegressor(
        iterations=iterations,
        learning_rate=0.04,
        depth=depth,
        l2_leaf_reg=10,
        loss_function='RMSE',
        monotone_constraints=mono_vec,
        random_seed=42,
        verbose=0
    )


def compute_context_weighted_overall_and_shap(rubric_models, X_scoring_df, contexts):
    """
    Tính điểm từng tiêu chí từ 5 mô hình CatBoost, hợp nhất `overall_score` theo đúng
    Ma trận Trọng số Bối cảnh và tính TreeSHAP tổng hợp theo tính chất cộng tính tuyến tính:
        phi_overall = sum_k w_k(c) * phi_k
    """
    pool = Pool(X_scoring_df, cat_features=CATEGORICAL_FEATURE_COLS)
    n_rows = len(X_scoring_df)
    rubric_preds = {}
    shap_per_target = {}
    base_per_target = {}

    for target in RUBRIC_TARGET_COLS:
        model = rubric_models[target]
        preds = np.clip(model.predict(pool), 0.0, 100.0)
        rubric_preds[target] = preds
        sv_full = model.get_feature_importance(pool, type='ShapValues')
        shap_per_target[target] = sv_full[:, :-1]
        base_per_target[target] = sv_full[:, -1]

    overall_preds = np.zeros(n_rows, dtype=np.float64)
    overall_shap = np.zeros((n_rows, len(SCORING_FEATURE_COLS)), dtype=np.float64)
    overall_base = np.zeros(n_rows, dtype=np.float64)

    for i in range(n_rows):
        ctx = str(contexts[i]).strip().lower()
        w_vec = CONTEXT_WEIGHTS_MAP.get(ctx, CONTEXT_WEIGHTS_MAP['do_an'])
        for w_k, target in zip(w_vec, RUBRIC_TARGET_COLS):
            overall_preds[i] += w_k * rubric_preds[target][i]
            overall_shap[i] += w_k * shap_per_target[target][i]
            overall_base[i] += w_k * base_per_target[target][i]

    return rubric_preds, overall_preds, overall_shap, overall_base


def extract_top_shap_factors(shap_vec, row_series, feature_cols, top_k=5):
    """Trích xuất Top Điểm trừ và Top Điểm cộng hành vi (loại bỏ cột cờ bối cảnh)."""
    sorted_indices = np.argsort(shap_vec)
    penalties = []
    strengths = []

    for f_i in sorted_indices:
        fname = feature_cols[f_i]
        if fname in NON_ACTIONABLE_SHAP_FEATURES:
            continue
        impact = float(shap_vec[f_i])
        if impact < -0.05:
            val = float(row_series[fname])
            penalties.append({
                "feature": fname,
                "feature_vi": FEATURE_DESCRIPTIONS_VI.get(fname, fname),
                "description": FEATURE_DESCRIPTIONS_VI.get(fname, fname),
                "value": round(val, 3),
                "measured_value": round(val, 3),
                "shap_impact": round(impact, 2),
                "impact": round(impact, 2)
            })
            if len(penalties) >= top_k:
                break

    for f_i in sorted_indices[::-1]:
        fname = feature_cols[f_i]
        if fname in NON_ACTIONABLE_SHAP_FEATURES:
            continue
        impact = float(shap_vec[f_i])
        if impact > 0.05:
            val = float(row_series[fname])
            strengths.append({
                "feature": fname,
                "feature_vi": FEATURE_DESCRIPTIONS_VI.get(fname, fname),
                "description": FEATURE_DESCRIPTIONS_VI.get(fname, fname),
                "value": round(val, 3),
                "measured_value": round(val, 3),
                "shap_impact": round(impact, 2),
                "impact": round(impact, 2)
            })
            if len(strengths) >= top_k:
                break

    return penalties, strengths


METADATA_CSV_PATH = os.path.join(PROJECT_ROOT, "data", "metadata.csv")
MANIFEST_CSV_PATH = os.path.join(PROJECT_ROOT, "data", "manifests", "presentation_corpus_manifest.csv")


def load_speaker_group_mapping():
    """
    Nạp ánh xạ video_id -> speaker_group_id từ data/metadata.csv (ưu tiên)
    hoặc presentation_corpus_manifest.csv để gom chung các video trùng source_url.
    """
    mapping = {}
    for path, id_col in [(METADATA_CSV_PATH, "video_id"), (MANIFEST_CSV_PATH, "recording_id")]:
        if not os.path.exists(path):
            continue
        try:
            df_m = pd.read_csv(path)
            if id_col in df_m.columns and "speaker_group_id" in df_m.columns:
                for _, r in df_m.iterrows():
                    vid = str(r[id_col]).strip().upper()
                    grp = r["speaker_group_id"]
                    if vid and pd.notna(grp) and str(grp).strip():
                        mapping.setdefault(vid, str(grp).strip())
        except Exception:
            pass
    return mapping


def attach_speaker_groups(df_real):
    """Gắn cột speaker_group_id (và speaker_id đồng bộ) cho từng mẫu video thực tế."""
    df_out = df_real.copy()
    group_map = load_speaker_group_mapping()
    df_out["speaker_group_id"] = df_out["video_id"].apply(
        lambda v: group_map.get(str(v).strip().upper(), f"spk_{str(v).strip().lower()}")
    )
    df_out["speaker_id"] = df_out["speaker_group_id"]
    return df_out


def build_context_cv_splitter(n_splits=5):
    """Ưu tiên StratifiedGroupKFold theo bối cảnh + speaker_group_id, fallback GroupKFold."""
    if StratifiedGroupKFold is not None:
        return StratifiedGroupKFold(n_splits=n_splits)
    return GroupKFold(n_splits=n_splits)


def build_augmented_multimodal_corpus(df_real, target_total_samples=320, seed=42):
    """
    Tạo bản mở rộng chỉ từ tập df_real được truyền vào (ví dụ tập Train của từng fold),
    gắn chặt parent_id và speaker_group_id về đúng mẫu gốc để tuyệt đối KHÔNG rò rỉ
    giữa Train và Validation!
    """
    rng = np.random.default_rng(seed)

    ctx_cols = ['ctx_01_do_an', 'ctx_02_hung_bien', 'ctx_03_pitching']
    vis_cols = [c for c in df_real.columns if c.startswith('vis_')]
    aud_cols = [c for c in df_real.columns if c.startswith('aud_')]
    feature_123d_cols = ctx_cols + vis_cols + aud_cols
    assert len(feature_123d_cols) == 123, f"Expected 123 features, got {len(feature_123d_cols)}"

    df_base = attach_speaker_groups(df_real) if "speaker_group_id" not in df_real.columns else df_real.copy()
    vis_stds = df_base[vis_cols].std().fillna(0.0).replace(0, 0.05).to_dict()
    aud_stds = df_base[aud_cols].std().fillna(0.0).replace(0, 0.05).to_dict()

    augmented_rows = []
    for _, row in df_base.iterrows():
        r_dict = row.to_dict()
        vid_id = str(r_dict['video_id']).upper()
        grp_id = str(r_dict['speaker_group_id'])
        r_dict['parent_id'] = vid_id
        r_dict['speaker_id'] = grp_id
        r_dict['speaker_group_id'] = grp_id
        r_dict['is_real_video'] = 1
        augmented_rows.append(r_dict)

    contexts = ['do_an', 'hung_bien', 'pitching']
    n_aug_needed = max(0, target_total_samples - len(df_base))
    samples_per_ctx = max(1, n_aug_needed // 3) if n_aug_needed > 0 else 0

    for ctx in contexts:
        df_ctx = df_base[df_base['presentation_context'] == ctx]
        use_global_pool = len(df_ctx) == 0
        pool_df = df_base if use_global_pool else df_ctx

        for i in range(samples_per_ctx):
            # Chỉ biến đổi nhẹ quanh 1 parent duy nhất để giữ nguyên speaker_group_id
            base_row = pool_df.iloc[int(rng.integers(0, len(pool_df)))]
            parent_vid = str(base_row['video_id']).upper()
            parent_grp = str(base_row['speaker_group_id'])

            vis_dict = {}
            for col in vis_cols:
                val = float(base_row[col])
                noise = float(rng.normal(0.0, vis_stds[col] * 0.15))
                vis_dict[col] = val + noise

            aud_dict = {}
            for col in aud_cols:
                val = float(base_row[col])
                noise = float(rng.normal(0.0, aud_stds[col] * 0.15))
                aud_dict[col] = val + noise

            vis_dict['vis_02_eye_contact_ratio'] = float(np.clip(vis_dict['vis_02_eye_contact_ratio'], 0.15, 0.98))
            vis_dict['vis_29_gaze_deviation_ratio'] = float(np.clip(1.0 - vis_dict['vis_02_eye_contact_ratio'], 0.02, 0.85))
            vis_dict['vis_17_posture_violation_ratio'] = float(np.clip(vis_dict['vis_17_posture_violation_ratio'], 0.0, 0.75))
            vis_dict['vis_10_smile_active_ratio'] = float(np.clip(vis_dict['vis_10_smile_active_ratio'], 0.02, 0.85))
            aud_dict['aud_01_wpm_speech_rate'] = float(np.clip(aud_dict['aud_01_wpm_speech_rate'], 75.0, 195.0))
            aud_dict['aud_05_filler_words_per_min'] = float(np.clip(aud_dict['aud_05_filler_words_per_min'], 0.1, 11.5))
            aud_dict['aud_04_dead_air_ratio'] = float(np.clip(aud_dict['aud_04_dead_air_ratio'], 0.0, 0.35))
            aud_dict['aud_08_f0_std_hz'] = float(np.clip(aud_dict['aud_08_f0_std_hz'], 8.0, 65.0))

            ctx_3d = {
                'ctx_01_do_an': 1.0 if ctx == 'do_an' else 0.0,
                'ctx_02_hung_bien': 1.0 if ctx == 'hung_bien' else 0.0,
                'ctx_03_pitching': 1.0 if ctx == 'pitching' else 0.0,
            }

            scores = compute_scientific_rubric_scores(vis_dict, aud_dict, ctx)

            aug_row = {
                'video_id': f"AUG_{ctx.upper()}_{i+1:03d}",
                'parent_id': parent_vid,
                'speaker_id': parent_grp,
                'speaker_group_id': parent_grp,
                'presentation_context': ctx,
                **ctx_3d,
                **vis_dict,
                **aud_dict,
                **scores,
                'is_real_video': 0
            }
            augmented_rows.append(aug_row)

    df_train_all = pd.DataFrame(augmented_rows)
    return df_train_all, feature_123d_cols


def evaluate_baselines_b0_to_b4_speaker_grouped(df_real, feature_123d_cols):
    """
    Đánh giá công bằng B0 -> B4 bằng GroupKFold/StratifiedGroupKFold 5-fold trên các video thực tế,
    phân nhóm nghiêm ngặt theo speaker_group_id (gom nhóm các video trùng source_url).
    """
    df_eval = df_real[df_real['video_id'].astype(str).str.upper() != 'HB_001'].copy().reset_index(drop=True)
    if len(df_eval) < 10:
        df_eval = df_real.copy().reset_index(drop=True)
    df_eval = attach_speaker_groups(df_eval)

    groups = df_eval['speaker_group_id'].to_numpy()
    n_groups = int(df_eval['speaker_group_id'].nunique())
    n_splits = min(5, n_groups)
    splitter = build_context_cv_splitter(n_splits=n_splits)

    y_true = df_eval['overall_score'].to_numpy(dtype=np.float64)
    strat_y = df_eval['presentation_context'].astype(str).to_numpy()
    preds_map = {k: np.zeros(len(df_eval), dtype=np.float64) for k in ["B0_Median", "B1_SRS_Rule", "B2_Ridge_Core", "B3_CatBoost_Core", "B4_CatBoost_123D"]}

    for train_idx, val_idx in splitter.split(df_eval, strat_y, groups=groups):
        tr_df = df_eval.iloc[train_idx]
        va_df = df_eval.iloc[val_idx]

        # B0: Median Baseline
        med_val = float(np.median(tr_df['overall_score']))
        preds_map["B0_Median"][val_idx] = med_val

        # B1: Hàm điểm quy tắc Đa bối cảnh (do_an, hung_bien, pitching)
        for v_i in val_idx:
            row_v = df_eval.iloc[v_i]
            ctx_rule = compute_scientific_rubric_scores(row_v, row_v, row_v.get('presentation_context', 'do_an'))
            preds_map["B1_SRS_Rule"][v_i] = ctx_rule["overall_score"]

        # B2: Ridge với Core Features (fit StandardScaler bên trong train fold)
        pipe_ridge = Pipeline([
            ("scaler", StandardScaler()),
            ("ridge", Ridge(alpha=10.0, random_state=42))
        ])
        pipe_ridge.fit(tr_df[CORE_FEATURE_COLS], tr_df['overall_score'])
        preds_map["B2_Ridge_Core"][val_idx] = np.clip(pipe_ridge.predict(va_df[CORE_FEATURE_COLS]), 0.0, 100.0)

        # B3: CatBoost nông (depth=3, l2_leaf_reg=10) với Core Features
        cb_core = CatBoostRegressor(iterations=250, learning_rate=0.04, depth=3, l2_leaf_reg=10, random_seed=42, verbose=0)
        cb_core.fit(tr_df[CORE_FEATURE_COLS], tr_df['overall_score'])
        preds_map["B3_CatBoost_Core"][val_idx] = np.clip(cb_core.predict(va_df[CORE_FEATURE_COLS]), 0.0, 100.0)

        # B4: CatBoost với 123D
        cb_123d = CatBoostRegressor(iterations=250, learning_rate=0.04, depth=4, l2_leaf_reg=10, random_seed=42, verbose=0)
        cb_123d.fit(tr_df[feature_123d_cols], tr_df['overall_score'])
        preds_map["B4_CatBoost_123D"][val_idx] = np.clip(cb_123d.predict(va_df[feature_123d_cols]), 0.0, 100.0)

    comparison = {}
    print("\n[BẢNG ĐỐI CHIẾU BASELINE B0 -> B4 TRÊN VIDEO THỰC TẾ (SPEAKER_GROUP CV 5-FOLD)]:")
    for name, p_arr in preds_map.items():
        mae = float(mean_absolute_error(y_true, p_arr))
        rmse = float(np.sqrt(mean_squared_error(y_true, p_arr)))
        r2 = float(r2_score(y_true, p_arr))
        sp_corr, _ = spearmanr(y_true, p_arr)
        sp_val = 0.0 if np.isnan(sp_corr) else float(sp_corr)
        comparison[name] = {
            "mae": round(mae, 3),
            "rmse": round(rmse, 3),
            "r2": round(r2, 4),
            "spearman_r": round(sp_val, 4),
            "n_real_videos": len(df_eval),
            "n_speaker_groups": n_groups
        }
        print(f"  • {name:<18} | MAE = {mae:5.2f} | RMSE = {rmse:5.2f} | R² = {r2:6.4f} | Spearman = {sp_val:6.4f}")
    print()
    return comparison


def generate_shap_visualizations(X_scoring_real, df_real, shap_vals, base_vals):
    """
    Xuất trực tiếp các biểu đồ giải thích hộp trắng SHAP XAI (Beeswarm Summary Plot & Waterfall Plot)
    với độ phân giải cao (300 DPI) dựa trên SHAP cộng tính theo ma trận trọng số bối cảnh.
    """
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt

        plots_dir = os.path.join(XAI_REPORTS_DIR, "plots")
        os.makedirs(plots_dir, exist_ok=True)

        actionable_cols = [c for c in SCORING_FEATURE_COLS if c not in NON_ACTIONABLE_SHAP_FEATURES]
        actionable_idx = [SCORING_FEATURE_COLS.index(c) for c in actionable_cols]
        shap_actionable = shap_vals[:, actionable_idx]

        display_names = [FEATURE_DESCRIPTIONS_VI.get(c, c) for c in actionable_cols]
        X_display = X_scoring_real[actionable_cols].copy()
        X_display.columns = display_names

        # 1. Biểu đồ SHAP Beeswarm Summary Plot (Top 15 đặc trưng toàn cục)
        plt.figure(figsize=(11, 7))
        shap.summary_plot(shap_actionable, X_display, max_display=15, show=False)
        plt.title("SHAP Beeswarm Plot: Top 15 Đặc trưng Ảnh hưởng Điểm Tổng kết (Context-Aware)", fontsize=12, fontweight="bold", pad=14)
        plt.tight_layout()
        beeswarm_path = os.path.join(plots_dir, "shap_beeswarm_overall_123d.png")
        plt.savefig(beeswarm_path, dpi=300, bbox_inches="tight")
        plt.close()

        # 2. Biểu đồ SHAP Bar Plot (Độ quan trọng trung bình |SHAP value|)
        plt.figure(figsize=(10, 6))
        shap.summary_plot(shap_actionable, X_display, plot_type="bar", max_display=15, show=False)
        plt.title("SHAP Feature Importance: Độ đóng góp tuyệt đối trung bình (|SHAP|)", fontsize=12, fontweight="bold", pad=14)
        plt.tight_layout()
        bar_path = os.path.join(plots_dir, "shap_bar_importance_123d.png")
        plt.savefig(bar_path, dpi=300, bbox_inches="tight")
        plt.close()

        # 3. Biểu đồ SHAP Waterfall Plot cho video mẫu đầu tiên (ví dụ DA_001)
        if len(X_scoring_real) > 0:
            base_v = float(base_vals[0])
            vid0 = str(df_real.iloc[0]["video_id"])
            exp_single = shap.Explanation(
                values=shap_actionable[0],
                base_values=base_v,
                data=X_display.iloc[0].to_numpy(),
                feature_names=display_names
            )
            plt.figure(figsize=(10, 6))
            shap.plots.waterfall(exp_single, max_display=12, show=False)
            plt.title(f"SHAP Waterfall Plot: Giải thích Điểm số Cá nhân ({vid0})", fontsize=12, fontweight="bold", pad=14)
            plt.tight_layout()
            waterfall_path = os.path.join(plots_dir, f"shap_waterfall_{vid0}.png")
            plt.savefig(waterfall_path, dpi=300, bbox_inches="tight")
            plt.close()

        print(f"[+] Đã xuất bộ biểu đồ SHAP XAI (Beeswarm, Bar, Waterfall 300 DPI) tại: {plots_dir}")
    except Exception as e:
        print(f"[!] Cảnh báo xuất hình ảnh biểu đồ SHAP: {e}")


def run_context_sensitivity_check(rubric_models, df_real):
    """
    Kiểm thử độ nhạy bối cảnh: giữ nguyên cùng một vector chỉ số đầu vào (ví dụ nói nhanh 148 WPM,
    cười nhiều AU12=0.35, nhìn thẳng 76%) và chấm lần lượt qua 3 bối cảnh (do_an, hung_bien, pitching).
    """
    sample_row = df_real.iloc[0].to_dict()
    sample_row['aud_01_wpm_speech_rate'] = 148.0
    sample_row['vis_10_smile_active_ratio'] = 0.35
    sample_row['vis_02_eye_contact_ratio'] = 0.76
    sample_row['vis_29_gaze_deviation_ratio'] = 0.24
    sample_row['vis_17_posture_violation_ratio'] = 0.12
    sample_row['aud_05_filler_words_per_min'] = 1.5
    sample_row['aud_08_f0_std_hz'] = 38.0

    results = {}
    print("[*] Kiểm thử Độ nhạy Bối cảnh (Context Sensitivity Test | WPM=148, Smile=0.35, Eye=0.76):")
    for ctx in ['do_an', 'hung_bien', 'pitching']:
        X_ctx = build_context_feature_dataframe(sample_row, override_context=ctx)
        r_preds, o_preds, o_shap, _ = compute_context_weighted_overall_and_shap(rubric_models, X_ctx, [ctx])
        penalties, strengths = extract_top_shap_factors(o_shap[0], X_ctx.iloc[0], SCORING_FEATURE_COLS, top_k=3)
        results[ctx] = {
            "eye_contact_score": round(float(r_preds['eye_contact_score'][0]), 2),
            "head_posture_score": round(float(r_preds['head_posture_score'][0]), 2),
            "facial_expression_score": round(float(r_preds['facial_expression_score'][0]), 2),
            "speech_rate_score": round(float(r_preds['speech_rate_score'][0]), 2),
            "filler_control_score": round(float(r_preds['filler_control_score'][0]), 2),
            "overall_score": round(float(o_preds[0]), 2),
            "top_strength": strengths[0]["feature"] if strengths else None,
            "top_penalty": penalties[0]["feature"] if penalties else None,
        }
        print(
            f"  • {ctx:<10} | Facial={results[ctx]['facial_expression_score']:5.2f} | "
            f"Speech={results[ctx]['speech_rate_score']:5.2f} | Overall={results[ctx]['overall_score']:5.2f}"
        )
    print()
    return results


def train_and_save_catboost_models():
    print("=" * 80)
    print("   BƯỚC 2: HUẤN LUYỆN CATBOOST ĐA BỐI CẢNH (CORE+CONTEXT, MONOTONE, SHAP CỘNG TÍNH)")
    print("=" * 80)

    os.makedirs(CATBOOST_WEIGHTS_DIR, exist_ok=True)
    os.makedirs(XAI_REPORTS_DIR, exist_ok=True)

    real_csv = os.path.join(FEATURES_DIR, "dut_prescorpus_real_123d.csv")
    if not os.path.exists(real_csv):
        raise FileNotFoundError(f"Chưa tìm thấy file {real_csv}. Hãy chạy Bước 1 trước!")

    df_real = pd.read_csv(real_csv)
    df_real = attach_speaker_groups(df_real)
    print(f"[*] Đã nạp {len(df_real)} mẫu video thực tế ({df_real['speaker_group_id'].nunique()} speaker_groups) từ: {real_csv}")

    feature_123d_cols = [c for c in df_real.columns if c.startswith(('ctx_', 'vis_', 'aud_'))]

    # 1. Chạy đối chiếu B0 -> B4 nghiêm ngặt trên dữ liệu thật theo speaker_group_id
    baseline_comparison = evaluate_baselines_b0_to_b4_speaker_grouped(
        df_real,
        feature_123d_cols
    )

    # 2. Chia CV trên dữ liệu thật theo speaker_group_id (loại HB_001 ngoài phạm vi)
    #    và CHỈ sinh Augmentation bên trong tập Train của từng fold để chống tuyệt đối rò rỉ dữ liệu!
    df_cv_real = df_real[df_real['video_id'].astype(str).str.upper() != 'HB_001'].copy().reset_index(drop=True)
    if len(df_cv_real) < 10:
        df_cv_real = df_real.copy().reset_index(drop=True)

    groups_cv = df_cv_real['speaker_group_id'].to_numpy()
    strat_cv = df_cv_real['presentation_context'].astype(str).to_numpy()
    n_splits_cv = min(5, int(df_cv_real['speaker_group_id'].nunique()))
    cv_splitter = build_context_cv_splitter(n_splits=n_splits_cv)
    cv_folds = list(cv_splitter.split(df_cv_real, strat_cv, groups=groups_cv))

    # Tạo tập huấn luyện mở rộng toàn cục (sau CV) để lưu CSV và huấn luyện model cuối
    df_train_all, feature_123d_cols = build_augmented_multimodal_corpus(df_cv_real, target_total_samples=320)
    train_csv_path = os.path.join(FEATURES_DIR, "dut_prescorpus_train_123d.csv")
    df_train_all.to_csv(train_csv_path, index=False, encoding='utf-8-sig')
    print(f"[*] Đã lưu bộ dữ liệu huấn luyện ({len(df_train_all)} mẫu) tại: {train_csv_path}")

    X_all_scoring = build_context_feature_dataframe(df_train_all)
    w_all = compute_context_sample_weights(df_train_all['presentation_context'])
    all_pool = Pool(X_all_scoring, cat_features=CATEGORICAL_FEATURE_COLS, weight=w_all)

    metrics_report = {}
    trained_rubric_models = {}
    oof_rubric_preds = {t: np.zeros(len(df_cv_real), dtype=np.float64) for t in RUBRIC_TARGET_COLS}
    t_overall_start = time.perf_counter()

    for target in RUBRIC_TARGET_COLS:
        y_all = df_train_all[target]
        fold_rmses, fold_maes, fold_r2s = [], [], []
        t0 = time.perf_counter()

        for fold_idx, (train_idx, val_idx) in enumerate(cv_folds):
            tr_real_fold = df_cv_real.iloc[train_idx].copy().reset_index(drop=True)
            va_real = df_cv_real.iloc[val_idx].copy().reset_index(drop=True)

            # Augmentation chỉ được phép sinh từ tập Train của chính fold này
            fold_target_n = max(len(tr_real_fold), int(round(320 * (len(tr_real_fold) / max(len(df_cv_real), 1)))))
            tr_aug_fold, _ = build_augmented_multimodal_corpus(
                tr_real_fold,
                target_total_samples=fold_target_n,
                seed=42 + fold_idx
            )

            X_tr_fold = build_context_feature_dataframe(tr_aug_fold)
            w_tr_fold = compute_context_sample_weights(tr_aug_fold['presentation_context'])
            X_va_fold = build_context_feature_dataframe(va_real)

            tr_pool = Pool(X_tr_fold, label=tr_aug_fold[target], cat_features=CATEGORICAL_FEATURE_COLS, weight=w_tr_fold)
            va_pool = Pool(X_va_fold, cat_features=CATEGORICAL_FEATURE_COLS)

            cb = build_catboost_regressor_for_target(target)
            cb.fit(tr_pool, verbose=0)
            preds = np.clip(cb.predict(va_pool), 0.0, 100.0)
            oof_rubric_preds[target][val_idx] = preds

            fold_rmses.append(float(np.sqrt(mean_squared_error(va_real[target], preds))))
            fold_maes.append(float(mean_absolute_error(va_real[target], preds)))
            fold_r2s.append(float(r2_score(va_real[target], preds)))

        final_model = build_catboost_regressor_for_target(target)
        final_train_pool = Pool(X_all_scoring, label=y_all, cat_features=CATEGORICAL_FEATURE_COLS, weight=w_all)
        final_model.fit(final_train_pool, verbose=0)
        model_path = os.path.join(CATBOOST_WEIGHTS_DIR, f"catboost_{target}.cbm")
        final_model.save_model(model_path)
        trained_rubric_models[target] = final_model

        elapsed = time.perf_counter() - t0
        m_info = {
            "model_file": f"catboost_{target}.cbm",
            "cv_scheme": "SpeakerGroup_Disjoint_5Fold_ContextAware_Monotonic",
            "cv5_rmse": round(float(np.mean(fold_rmses)), 3),
            "cv5_mae": round(float(np.mean(fold_maes)), 3),
            "cv5_mae_std": round(float(np.std(fold_maes)), 3),
            "cv5_r2": round(float(np.mean(fold_r2s)), 4),
            "train_time_sec": round(elapsed, 2)
        }
        metrics_report[target] = m_info
        print(
            f"  [+] Đã train & lưu {m_info['model_file']:<34} | "
            f"GroupCV R² = {m_info['cv5_r2']:.4f} | MAE = {m_info['cv5_mae']:.2f} (SD={m_info['cv5_mae_std']:.2f}) | RMSE = {m_info['cv5_rmse']:.2f}"
        )

    # Tính OOF overall_score bằng Ma trận Trọng số Bối cảnh (khớp 100% quy chuẩn 3 bối cảnh)
    oof_overall = np.zeros(len(df_cv_real), dtype=np.float64)
    for i, ctx_raw in enumerate(df_cv_real['presentation_context']):
        w_vec = CONTEXT_WEIGHTS_MAP.get(str(ctx_raw).strip().lower(), CONTEXT_WEIGHTS_MAP['do_an'])
        oof_overall[i] = sum(w_k * oof_rubric_preds[t][i] for w_k, t in zip(w_vec, RUBRIC_TARGET_COLS))

    fold_o_rmses, fold_o_maes, fold_o_r2s = [], [], []
    y_cv_overall = df_cv_real['overall_score'].to_numpy(dtype=np.float64)
    for _, val_idx in cv_folds:
        fold_o_rmses.append(float(np.sqrt(mean_squared_error(y_cv_overall[val_idx], oof_overall[val_idx]))))
        fold_o_maes.append(float(mean_absolute_error(y_cv_overall[val_idx], oof_overall[val_idx])))
        fold_o_r2s.append(float(r2_score(y_cv_overall[val_idx], oof_overall[val_idx])))

    sp_overall, _ = spearmanr(y_cv_overall, oof_overall)
    overall_elapsed = time.perf_counter() - t_overall_start
    metrics_report['overall_score'] = {
        "model_file": "context_matrix_weighted_ensemble(5_rubric_models)",
        "cv_scheme": "ContextMatrixWeighted_SpeakerGroup_5Fold_EvalOnRealOnly",
        "cv5_rmse": round(float(np.mean(fold_o_rmses)), 3),
        "cv5_mae": round(float(np.mean(fold_o_maes)), 3),
        "cv5_mae_std": round(float(np.std(fold_o_maes)), 3),
        "cv5_r2": round(float(np.mean(fold_o_r2s)), 4),
        "oof_r2": round(float(r2_score(y_cv_overall, oof_overall)), 4),
        "oof_spearman_r": round(0.0 if np.isnan(sp_overall) else float(sp_overall), 4),
        "train_time_sec": round(overall_elapsed, 2)
    }
    print(
        f"  [+] Tổng hợp Context-Weighted Overall Score        | "
        f"GroupCV R² = {metrics_report['overall_score']['cv5_r2']:.4f} | "
        f"OOF R² = {metrics_report['overall_score']['oof_r2']:.4f} | "
        f"MAE = {metrics_report['overall_score']['cv5_mae']:.2f} | "
        f"Spearman = {metrics_report['overall_score']['oof_spearman_r']:.4f}"
    )

    baseline_comparison["B5_CatBoost_ContextAware_Weighted"] = {
        "mae": round(float(mean_absolute_error(y_cv_overall, oof_overall)), 3),
        "rmse": round(float(np.sqrt(mean_squared_error(y_cv_overall, oof_overall))), 3),
        "r2": metrics_report['overall_score']['oof_r2'],
        "spearman_r": metrics_report['overall_score']['oof_spearman_r'],
        "n_real_videos": len(df_cv_real),
        "n_speaker_groups": int(df_cv_real['speaker_group_id'].nunique())
    }

    context_sensitivity = run_context_sensitivity_check(trained_rubric_models, df_real)

    meta_json_path = os.path.join(CATBOOST_WEIGHTS_DIR, "model_metadata_123d.json")
    with open(meta_json_path, 'w', encoding='utf-8') as f:
        json.dump({
            "architecture": "Context-Aware Monotonic CatBoost Ensemble (5 Rubric Models + Context Matrix Weighting)",
            "evaluation_note": "Đánh giá bằng GroupKFold/StratifiedGroupKFold theo speaker_group_id, augment chỉ trong tập Train của từng fold, cân bằng trọng số 3 bối cảnh, gắn monotone_constraints và hợp nhất overall_score + TreeSHAP theo ma trận bối cảnh.",
            "num_features": len(SCORING_FEATURE_COLS),
            "categorical_features": CATEGORICAL_FEATURE_COLS,
            "scoring_feature_columns": SCORING_FEATURE_COLS,
            "core_feature_columns": CORE_FEATURE_COLS,
            "context_interaction_columns": CONTEXT_INTERACTION_COLS,
            "context_weights_map": {k: list(v) for k, v in CONTEXT_WEIGHTS_MAP.items()},
            "monotone_constraints_map": MONOTONE_CONSTRAINTS_MAP,
            "feature_columns_123d": feature_123d_cols,
            "target_columns": TARGET_COLS,
            "rubric_target_columns": RUBRIC_TARGET_COLS,
            "real_videos_count": len(df_real),
            "cv_real_videos_count": len(df_cv_real),
            "unique_speaker_groups": int(df_cv_real["speaker_group_id"].nunique()),
            "total_training_samples": len(df_train_all),
            "baseline_comparison_b0_to_b4": baseline_comparison,
            "metrics_5fold_cv": metrics_report,
            "context_sensitivity_test": context_sensitivity
        }, f, ensure_ascii=False, indent=2)

    if os.path.exists(TAILIEU_ROOT):
        tl_weights_dir = os.path.join(TAILIEU_ROOT, "weights", "catboost_scoring")
        os.makedirs(tl_weights_dir, exist_ok=True)
        for fname in os.listdir(CATBOOST_WEIGHTS_DIR):
            shutil.copy2(os.path.join(CATBOOST_WEIGHTS_DIR, fname), os.path.join(tl_weights_dir, fname))

    print("\n[*] Đang chạy TreeSHAP Cộng tính Đa Bối Cảnh cho từng video thực tế...")
    X_real_scoring = build_context_feature_dataframe(df_real)
    real_contexts = df_real['presentation_context'].tolist()
    rubric_preds_real, overall_preds_real, shap_vals, base_vals = compute_context_weighted_overall_and_shap(
        trained_rubric_models, X_real_scoring, real_contexts
    )

    generate_shap_visualizations(X_real_scoring, df_real, shap_vals, base_vals)

    for idx, row in df_real.iterrows():
        vid_id = row['video_id']
        ctx = row['presentation_context']
        penalties, strengths = extract_top_shap_factors(
            shap_vals[idx], X_real_scoring.iloc[idx], SCORING_FEATURE_COLS, top_k=5
        )

        pred_scores = {t: round(float(rubric_preds_real[t][idx]), 2) for t in RUBRIC_TARGET_COLS}
        pred_scores['overall_score'] = round(float(overall_preds_real[idx]), 2)

        xai_doc = {
            "video_id": vid_id,
            "context": ctx,
            "base_score_phi0": round(float(base_vals[idx]), 2),
            "predicted_scores": pred_scores,
            "ground_truth_scores": {t: round(float(row[t]), 2) for t in TARGET_COLS},
            "top_penalties_shap": penalties,
            "top_strengths_shap": strengths
        }
        out_xai = os.path.join(XAI_REPORTS_DIR, f"{vid_id}_xai.json")
        with open(out_xai, 'w', encoding='utf-8') as f:
            json.dump(xai_doc, f, ensure_ascii=False, indent=2)

    print("\n" + "=" * 80)
    print(f"[SUCCESS] ĐÃ HOÀN TẤT BƯỚC 2: HUẤN LUYỆN CATBOOST ĐA BỐI CẢNH & SHAP CỘNG TÍNH!")
    print("=" * 80)


if __name__ == "__main__":
    train_and_save_catboost_models()

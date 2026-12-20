# -*- coding: utf-8 -*-
"""
Đánh giá đối chứng chuẩn xác (offline 100%, ép language='vi', task='transcribe')
giữa Baseline A0 (vinai/PhoWhisper-small gốc) và A4 (PhoWhisper-FAD tự cải tiến)
trên tập Test độc lập người nói (DUT-Speech Test).
"""

import os
import sys
import json
import time

os.environ["HF_HUB_OFFLINE"] = "1"

import torch
import soundfile as sf
import pandas as pd
from transformers import WhisperProcessor, WhisperForConditionalGeneration


def _levenshtein(ref_seq, hyp_seq):
    m, n = len(ref_seq), len(hyp_seq)
    dp = list(range(n + 1))
    for i in range(1, m + 1):
        prev = dp[0]
        dp[0] = i
        for j in range(1, n + 1):
            temp = dp[j]
            cost = 0 if ref_seq[i - 1] == hyp_seq[j - 1] else 1
            dp[j] = min(dp[j] + 1, dp[j - 1] + 1, prev + cost)
            prev = temp
    return dp[n]


def jiwer_wer(refs, hyps):
    errs, total = 0, 0
    for r, h in zip(refs, hyps):
        rw, hw = r.split(), h.split()
        errs += _levenshtein(rw, hw)
        total += len(rw)
    return errs / max(total, 1)


def jiwer_cer(refs, hyps):
    errs, total = 0, 0
    for r, h in zip(refs, hyps):
        errs += _levenshtein(list(r), list(h))
        total += len(r)
    return errs / max(total, 1)

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(CURRENT_DIR)
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from phowhisper_fad_model import PhoWhisperFAD
from train_whisper_lora import compute_filler_f1_corpus


def evaluate_model(model, processor, df_test, data_dir, label="model"):
    model.eval()
    preds, refs = [], []
    t0 = time.time()
    for idx, row in df_test.iterrows():
        wav_path = os.path.join(data_dir, row["audio_filename"])
        audio, sr = sf.read(wav_path)
        feats = processor.feature_extractor(audio, sampling_rate=sr, return_tensors="pt").input_features
        with torch.no_grad():
            ids = model.generate(
                input_features=feats,
                language="vi",
                task="transcribe",
                max_new_tokens=128,
            )
        pred_txt = processor.tokenizer.batch_decode(ids, skip_special_tokens=True)[0].strip()
        preds.append(pred_txt)
        refs.append(str(row["transcription"]).strip())
    elapsed = time.time() - t0

    wer_val = round(100.0 * jiwer_wer(refs, preds), 2)
    cer_val = round(100.0 * jiwer_cer(refs, preds), 2)
    f_stats = compute_filler_f1_corpus(preds, refs)
    res = {
        "num_samples": len(refs),
        "wer": wer_val,
        "cer": cer_val,
        "word_acc": round(max(0.0, 100.0 - wer_val), 2),
        "char_acc": round(max(0.0, 100.0 - cer_val), 2),
        **f_stats,
        "eval_seconds": round(elapsed, 2),
    }
    print(f"[{label}] {res}")
    return res, preds, refs


def main():
    weight_dir = os.path.join(PROJECT_ROOT, "weights", "phowhisper_fad_vietnamese")
    data_dir = os.path.join(PROJECT_ROOT, "data", "processed", "dut_speech_16k")

    processor = WhisperProcessor.from_pretrained(weight_dir)
    df = pd.read_csv(os.path.join(data_dir, "metadata.csv"))
    df_test = df[df["speaker_id"].str.contains("hong_trang", case=False, na=False)].reset_index(drop=True)
    if len(df_test) == 0:
        df_test = df.tail(25).reset_index(drop=True)

    print(f"[*] Tập Test độc lập người nói: {len(df_test)} câu ({df_test['speaker_id'].unique().tolist()})")

    print("\n[*] Đang đánh giá Baseline A0 (vinai/PhoWhisper-small gốc)...")
    base_model = WhisperForConditionalGeneration.from_pretrained("vinai/PhoWhisper-small")
    base_model.config.forced_decoder_ids = None
    base_model.config.suppress_tokens = []
    a0_res, _, _ = evaluate_model(base_model, processor, df_test, data_dir, label="A0 Baseline")
    del base_model

    print("\n[*] Đang đánh giá A4 (PhoWhisper-FAD tự cải tiến)...")
    fad_model = PhoWhisperFAD.load_fad_weights(weight_dir, map_location="cpu")
    a4_res, a4_preds, a4_refs = evaluate_model(fad_model, processor, df_test, data_dir, label="A4 PhoWhisper-FAD")

    report_path = os.path.join(weight_dir, "experiment_a0_vs_fad_report_force_vi.json")
    report = {
        "architecture": "PhoWhisper-FAD (Multi-Scale AHG-Block + Aux Filler Head + Selective Unfreeze Layers 10-11)",
        "eval_protocol": "Speaker-Disjoint DUT-Speech Test (language='vi', task='transcribe')",
        "a0_baseline_force_vi": a0_res,
        "a4_phowhisper_fad_force_vi": a4_res,
        "sample_predictions": [
            {"ref": r, "pred": p} for r, p in list(zip(a4_refs, a4_preds))[:8]
        ],
    }
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)

    print("\n" + "=" * 76)
    print("  KẾT QUẢ CHÍNH THỨC (FORCE VI): A0 (GỐC) vs A4 (PHOWHISPER-FAD)")
    print("=" * 76)
    print(f"  • A0 Gốc          : Word Acc = {a0_res['word_acc']}% | Char Acc = {a0_res['char_acc']}% | Filler P/R/F1 = {a0_res['filler_precision']}% / {a0_res['filler_recall']}% / {a0_res['filler_f1']}%")
    print(f"  • A4 PhoWhisper-FAD: Word Acc = {a4_res['word_acc']}% | Char Acc = {a4_res['char_acc']}% | Filler P/R/F1 = {a4_res['filler_precision']}% / {a4_res['filler_recall']}% / {a4_res['filler_f1']}%")
    print(f"  • Đã lưu báo cáo tại: {report_path}")


if __name__ == "__main__":
    main()

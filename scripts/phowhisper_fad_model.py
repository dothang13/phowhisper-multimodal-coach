# -*- coding: utf-8 -*-
"""
=============================================================================
 KIẾN TRÚC TỰ CẢI TIẾN: PhoWhisper-FAD (Filler-Aware Dual-Branch PhoWhisper)
 Đề tài: Nền tảng Đánh giá Kỹ năng Thuyết trình Tự động Đa Phương thức (PBL6 - DUT)
 AI & Data Lead: Nguyễn Đỗ Thắng (102230046)
 Giảng viên hướng dẫn: TS. Lê Minh Trí

 MỔ XẺ & CAN THIỆP TRỰC TIẾP VÀO LÕI KIẾN TRÚC PHOWHISPER-SMALL (KHÔNG DÙNG PEFT/LoRA):
 1. Khối mới 1 — MultiScaleHesitationGate (AHG-Block):
    - Chèn trực tiếp giữa Encoder và Decoder Cross-Attention.
    - Gồm 2 nhánh Depthwise Conv1D đa tỷ lệ (k=3 bắt từ đệm ngắn 'ờ, à' ~60ms;
      k=7 bắt âm ngập ngừng kéo dài 'ờmmm, kiểu như' ~140ms) + Pointwise Fusion
      + Zero-Init Residual Gate (tanh(gamma) khởi tạo = 0 ở Epoch 0 để bảo toàn
      100% độ chính xác xuất phát của PhoWhisper, chống sốc gradient).
 2. Khối mới 2 — AuxFillerDetectionHead (Multi-Task Learning Branch):
    - Gắn song song sau AHG-Block bằng Attention Pooling + MLP Classifier để
      dự đoán câu nói có chứa từ đệm ngập ngừng hay không.
    - Ép ngược gradient xuống AHG-Block và Encoder layers 10–11 bắt buộc giữ
      nguyên đặc trưng âm học của từ đệm (tăng mạnh Filler Recall).
 3. Đóng băng chọn lọc (Selective Freezing) & Differential Learning Rate:
    - Đóng băng Conv1D Stem + Encoder Layers 0–9 + Decoder Layers 0–9 (giữ
      nguyên tri thức 844 giờ tiếng Việt chuẩn, chống Catastrophic Forgetting).
    - Mở khóa train full-rank 2 tầng cuối Encoder (10–11), 2 tầng cuối Decoder
      (10–11) với LR = 2e-5; train khối mới tự code với LR = 3e-4.
=============================================================================
"""

import os
import gc
import json
from typing import Any, Dict, List, Optional, Tuple

import torch
import torch.nn as nn
from transformers import WhisperConfig, WhisperForConditionalGeneration
from transformers.modeling_outputs import BaseModelOutput, Seq2SeqLMOutput


class MultiScaleHesitationGate(nn.Module):
    """
    Khối mới tự thiết kế 1 (AHG-Block):
    Bộ lọc tích chập đa tỷ lệ kết hợp cổng Residual khởi tạo bằng 0 (Zero-Init Gate),
    chèn giữa đầu ra Encoder (H_enc) và đầu vào Cross-Attention của Decoder.
    """

    def __init__(self, d_model: int = 768, dropout: float = 0.1):
        super().__init__()
        self.d_model = d_model
        self.norm = nn.LayerNorm(d_model)

        # Nhánh 1: Depthwise Conv1D k=3 (cửa sổ ~60ms — bắt âm đệm ngắn 'ờ', 'à', 'ừ')
        self.dw_conv_short = nn.Conv1d(
            in_channels=d_model,
            out_channels=d_model,
            kernel_size=3,
            padding=1,
            groups=d_model,
        )
        # Nhánh 2: Depthwise Conv1D k=7 (cửa sổ ~140ms — bắt ngập ngừng kéo dài 'ờmmm', 'kiểu như')
        self.dw_conv_long = nn.Conv1d(
            in_channels=d_model,
            out_channels=d_model,
            kernel_size=7,
            padding=3,
            groups=d_model,
        )

        # Hợp nhất 2 nhánh đa tỷ lệ -> chiếu về d_model
        self.pw_fusion = nn.Conv1d(in_channels=d_model * 2, out_channels=d_model, kernel_size=1)
        self.act = nn.GELU()
        self.dropout = nn.Dropout(dropout)

        # Cổng học được (Zero-Init Gate): khởi tạo = 0 để ở Epoch 0, H_out == H_enc
        # giúp giữ nguyên 100% độ chính xác nền của PhoWhisper và tăng dần mượt mà khi train.
        self.gate = nn.Parameter(torch.zeros(1, 1, d_model))

    def forward(self, hidden_states: torch.Tensor) -> torch.Tensor:
        # hidden_states: (B, T, D)
        x = self.norm(hidden_states)
        x_t = x.transpose(1, 2)  # (B, D, T)

        h_short = self.act(self.dw_conv_short(x_t))
        h_long = self.act(self.dw_conv_long(x_t))

        h_cat = torch.cat([h_short, h_long], dim=1)  # (B, 2D, T)
        delta = self.pw_fusion(h_cat).transpose(1, 2)  # (B, T, D)
        delta = self.dropout(delta)

        return hidden_states + torch.tanh(self.gate) * delta


class AuxFillerDetectionHead(nn.Module):
    """
    Khối mới tự thiết kế 2 (Nhánh Học Đa nhiệm — Multi-Task Learning):
    Nhận đầu ra sau AHG-Block (B, T, D) -> Attention Pooling -> MLP -> Logit nhị phân
    dự đoán câu nói có chứa sự kiện ngập ngừng / từ đệm hay không.
    """

    def __init__(self, d_model: int = 768, hidden_dim: int = 256, dropout: float = 0.15):
        super().__init__()
        self.attn_pool = nn.Sequential(
            nn.LayerNorm(d_model),
            nn.Linear(d_model, 1),
        )
        self.classifier = nn.Sequential(
            nn.Linear(d_model, hidden_dim),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(hidden_dim, 1),
        )

    def forward(self, encoder_hidden_states: torch.Tensor) -> torch.Tensor:
        # encoder_hidden_states: (B, T, D)
        attn_logits = self.attn_pool(encoder_hidden_states)  # (B, T, 1)
        attn_weights = torch.softmax(attn_logits, dim=1)
        pooled = (encoder_hidden_states * attn_weights).sum(dim=1)  # (B, D)
        logits = self.classifier(pooled).squeeze(-1)  # (B,)
        return logits


class PhoWhisperFADEncoderWrapper(nn.Module):
    """
    Lớp bọc trực tiếp WhisperEncoder để chèn AHG-Block vào luồng xử lý chuẩn của
    cả forward() lẫn generate() (khi inference / beam search).
    """

    def __init__(self, base_encoder: nn.Module, ahg_block: MultiScaleHesitationGate):
        super().__init__()
        self.base_encoder = base_encoder
        self.ahg_block = ahg_block

    def forward(self, *args, **kwargs):
        outputs = self.base_encoder(*args, **kwargs)
        if isinstance(outputs, BaseModelOutput):
            enhanced = self.ahg_block(outputs.last_hidden_state)
            return BaseModelOutput(
                last_hidden_state=enhanced,
                hidden_states=outputs.hidden_states,
                attentions=outputs.attentions,
            )
        # Fallback cho tuple output
        enhanced = self.ahg_block(outputs[0])
        return (enhanced,) + outputs[1:]

    def __getattr__(self, name: str):
        try:
            return super().__getattr__(name)
        except AttributeError:
            return getattr(self.base_encoder, name)


class PhoWhisperFAD(WhisperForConditionalGeneration):
    """
    Mô hình PhoWhisper-FAD (Filler-Aware Dual-Branch PhoWhisper) kế thừa trực tiếp
    từ WhisperForConditionalGeneration, không sử dụng wrapper PEFT/LoRA.
    """

    def __init__(self, config: WhisperConfig, unfreeze_top_n: int = 2, aux_hidden_dim: int = 256):
        super().__init__(config)
        self.unfreeze_top_n = unfreeze_top_n
        self.aux_hidden_dim = aux_hidden_dim

        # Khởi tạo 2 khối kiến trúc mới tự code (chỉ đăng ký ahg_block tại 1 vị trí duy nhất
        # trong encoder wrapper để tránh trùng shared tensor khi lưu safetensors)
        ahg_block = MultiScaleHesitationGate(d_model=config.d_model, dropout=0.1)
        self.aux_filler_head = AuxFillerDetectionHead(
            d_model=config.d_model, hidden_dim=aux_hidden_dim, dropout=0.15
        )

        # Chèn trực tiếp AHG-Block vào đầu ra của Encoder
        self.model.encoder = PhoWhisperFADEncoderWrapper(self.model.encoder, ahg_block)

    @property
    def ahg_block(self) -> MultiScaleHesitationGate:
        return self.model.encoder.ahg_block

    @classmethod
    def from_base_phowhisper(
        cls,
        base_model_name: str = "vinai/PhoWhisper-small",
        unfreeze_top_n: int = 2,
        aux_hidden_dim: int = 256,
    ) -> "PhoWhisperFAD":
        """
        Nạp trọng số nền từ vinai/PhoWhisper-small (Zero-Copy để giảm ~1GB Peak RAM),
        gắn 2 khối mới tự thiết kế (AHG-Block + AuxFillerDetectionHead) và áp dụng Đóng băng chọn lọc.
        """
        base = WhisperForConditionalGeneration.from_pretrained(
            base_model_name,
            low_cpu_mem_usage=True,
        )
        # Khởi tạo khung PhoWhisperFAD trên meta device (0 byte RAM) rồi gắn trực tiếp trọng số từ base (Zero-Copy)
        with torch.device("meta"):
            fad_model = cls(base.config, unfreeze_top_n=unfreeze_top_n, aux_hidden_dim=aux_hidden_dim)

        d_model = base.config.d_model
        fad_model.model.encoder.base_encoder = base.model.encoder
        fad_model.model.encoder.ahg_block = MultiScaleHesitationGate(d_model=d_model, dropout=0.1)
        fad_model.model.decoder = base.model.decoder
        fad_model.proj_out = base.proj_out
        fad_model.aux_filler_head = AuxFillerDetectionHead(d_model=d_model, hidden_dim=aux_hidden_dim, dropout=0.2)

        fad_model.config.forced_decoder_ids = None
        fad_model.config.suppress_tokens = []
        fad_model.generation_config = base.generation_config
        fad_model.generation_config.forced_decoder_ids = None
        fad_model.generation_config.suppress_tokens = []

        del base
        gc.collect()

        fad_model.apply_selective_freezing(unfreeze_top_n=unfreeze_top_n)
        return fad_model

    def apply_selective_freezing(self, unfreeze_top_n: int = 2):
        """
        Đóng băng chọn lọc để bảo toàn tri thức 844h tiếng Việt (chống Catastrophic Forgetting):
        - Đóng băng: Conv1D Stem, Encoder Layers 0..(12-N-1), Decoder Layers 0..(12-N-1)
        - Mở khóa train full-rank:
            + 2 tầng cuối Encoder (layers 10, 11) + encoder.layer_norm
            + 2 tầng cuối Decoder (layers 10, 11) + decoder.layer_norm
            + Toàn bộ 2 khối mới tự code: ahg_block & aux_filler_head
        """
        # 1. Đóng băng toàn bộ trước
        for p in self.parameters():
            p.requires_grad = False

        # 2. Mở khóa 100% 2 khối mới tự code
        for p in self.ahg_block.parameters():
            p.requires_grad = True
        for p in self.aux_filler_head.parameters():
            p.requires_grad = True

        # 3. Mở khóa N tầng cuối Encoder & Decoder
        enc = self.model.encoder.base_encoder
        dec = self.model.decoder
        n_enc = len(enc.layers)
        n_dec = len(dec.layers)

        for idx in range(max(0, n_enc - unfreeze_top_n), n_enc):
            for p in enc.layers[idx].parameters():
                p.requires_grad = True
        for p in enc.layer_norm.parameters():
            p.requires_grad = True

        for idx in range(max(0, n_dec - unfreeze_top_n), n_dec):
            for p in dec.layers[idx].parameters():
                p.requires_grad = True
        for p in dec.layer_norm.parameters():
            p.requires_grad = True

    def forward(
        self,
        input_features: Optional[torch.FloatTensor] = None,
        attention_mask: Optional[torch.LongTensor] = None,
        decoder_input_ids: Optional[torch.LongTensor] = None,
        decoder_attention_mask: Optional[torch.LongTensor] = None,
        head_mask: Optional[torch.Tensor] = None,
        decoder_head_mask: Optional[torch.Tensor] = None,
        cross_attn_head_mask: Optional[torch.Tensor] = None,
        encoder_outputs: Optional[Tuple[Tuple[torch.FloatTensor]]] = None,
        past_key_values: Optional[Tuple[Tuple[torch.FloatTensor]]] = None,
        decoder_inputs_embeds: Optional[Tuple[torch.FloatTensor]] = None,
        decoder_position_ids: Optional[Tuple[torch.LongTensor]] = None,
        labels: Optional[torch.LongTensor] = None,
        use_cache: Optional[bool] = None,
        output_attentions: Optional[bool] = None,
        output_hidden_states: Optional[bool] = None,
        return_dict: Optional[bool] = None,
        has_filler: Optional[torch.FloatTensor] = None,  # Nhãn phụ cho Multi-Task Loss (Trainer dùng)
        **kwargs,
    ):
        outputs = super().forward(
            input_features=input_features,
            attention_mask=attention_mask,
            decoder_input_ids=decoder_input_ids,
            decoder_attention_mask=decoder_attention_mask,
            head_mask=head_mask,
            decoder_head_mask=decoder_head_mask,
            cross_attn_head_mask=cross_attn_head_mask,
            encoder_outputs=encoder_outputs,
            past_key_values=past_key_values,
            decoder_inputs_embeds=decoder_inputs_embeds,
            decoder_position_ids=decoder_position_ids,
            labels=labels,
            use_cache=use_cache,
            output_attentions=output_attentions,
            output_hidden_states=output_hidden_states,
            return_dict=True,
            **kwargs,
        )

        # Tính thêm logit nhánh phụ AuxFillerDetectionHead khi có encoder_last_hidden_state
        if outputs.encoder_last_hidden_state is not None:
            outputs["aux_filler_logits"] = self.aux_filler_head(outputs.encoder_last_hidden_state)
        return outputs

    def generate(self, *args, **kwargs):
        kwargs.pop("has_filler", None)
        kwargs.pop("labels", None)
        return super().generate(*args, **kwargs)

    def get_differential_param_groups(
        self,
        lr_new_modules: float = 3e-4,
        lr_backbone_unfrozen: float = 2e-5,
        weight_decay: float = 0.01,
    ) -> List[Dict[str, Any]]:
        """
        Tạo 2 nhóm tốc độ học riêng biệt (Differential Learning Rate):
        - Nhóm 1 (LR = 3e-4): 2 khối mới tự code (AHG-Block + Aux Filler Head)
        - Nhóm 2 (LR = 2e-5): Các tầng Encoder/Decoder 10–11 mở khóa (học êm, chống quên)
        """
        no_decay_keys = ("bias", "layer_norm", "norm", "gate")
        new_decay, new_nodecay = [], []
        bb_decay, bb_nodecay = [], []

        for name, param in self.named_parameters():
            if not param.requires_grad:
                continue
            is_new = ("ahg_block" in name) or ("aux_filler_head" in name)
            is_no_decay = any(k in name.lower() for k in no_decay_keys)
            if is_new:
                (new_nodecay if is_no_decay else new_decay).append(param)
            else:
                (bb_nodecay if is_no_decay else bb_decay).append(param)

        groups = []
        if new_decay:
            groups.append({"params": new_decay, "lr": lr_new_modules, "weight_decay": weight_decay})
        if new_nodecay:
            groups.append({"params": new_nodecay, "lr": lr_new_modules, "weight_decay": 0.0})
        if bb_decay:
            groups.append({"params": bb_decay, "lr": lr_backbone_unfrozen, "weight_decay": weight_decay})
        if bb_nodecay:
            groups.append({"params": bb_nodecay, "lr": lr_backbone_unfrozen, "weight_decay": 0.0})
        return groups

    def get_trainable_summary(self) -> Dict[str, Any]:
        total = sum(p.numel() for p in self.parameters())
        trainable = sum(p.numel() for p in self.parameters() if p.requires_grad)
        new_mod = sum(p.numel() for p in self.ahg_block.parameters()) + sum(
            p.numel() for p in self.aux_filler_head.parameters()
        )
        unfrozen_bb = trainable - new_mod
        frozen = total - trainable
        return {
            "total_params": total,
            "frozen_params": frozen,
            "unfrozen_backbone_params": unfrozen_bb,
            "custom_new_modules_params": new_mod,
            "trainable_params": trainable,
            "trainable_percent": round(100.0 * trainable / max(total, 1), 2),
        }

    def print_architecture_summary(self):
        s = self.get_trainable_summary()
        print("=" * 72)
        print("  KIẾN TRÚC TỰ CẢI TIẾN: PhoWhisper-FAD (Custom PyTorch Architecture)")
        print("=" * 72)
        print(f"  • Tổng số tham số             : {s['total_params']:,}")
        print(f"  • Đóng băng (Frozen 0–9)      : {s['frozen_params']:,}")
        print(f"  • Mở khóa train (Layers 10–11): {s['unfrozen_backbone_params']:,}")
        print(f"  • Khối mới tự code (AHG+Aux)  : {s['custom_new_modules_params']:,}")
        print(f"  • Tổng tham số huấn luyện     : {s['trainable_params']:,} ({s['trainable_percent']}%)")
        print("=" * 72)

    def save_fad_weights(self, save_dir: str):
        """
        Chỉ lưu các tham số đã huấn luyện (AHG-Block, Aux Filler Head, Encoder/Decoder layers 10–11)
        thành file gọn nhẹ `phowhisper_fad_trainable.pt` + metadata JSON.
        """
        os.makedirs(save_dir, exist_ok=True)
        trainable_state = {
            k: v.detach().cpu()
            for k, v in self.state_dict().items()
            if self._is_trainable_or_custom_key(k)
        }
        torch.save(trainable_state, os.path.join(save_dir, "phowhisper_fad_trainable.pt"))
        meta = {
            "architecture": "PhoWhisper-FAD",
            "base_model": "vinai/PhoWhisper-small",
            "unfreeze_top_n": self.unfreeze_top_n,
            "aux_hidden_dim": self.aux_hidden_dim,
            "summary": self.get_trainable_summary(),
        }
        with open(os.path.join(save_dir, "fad_config.json"), "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=2, ensure_ascii=False)

    def _is_trainable_or_custom_key(self, key: str) -> bool:
        if "ahg_block" in key or "aux_filler_head" in key:
            return True
        for name, p in self.named_parameters():
            if name == key and p.requires_grad:
                return True
        return False

    @classmethod
    def load_fad_weights(
        cls,
        save_dir: str,
        base_model_name: str = "vinai/PhoWhisper-small",
        map_location: str = "cpu",
        quantize_int8: bool = False,
    ) -> "PhoWhisperFAD":
        cfg_path = os.path.join(save_dir, "fad_config.json")
        unfreeze_top_n, aux_hidden_dim = 2, 256
        if os.path.exists(cfg_path):
            with open(cfg_path, "r", encoding="utf-8") as f:
                meta = json.load(f)
            unfreeze_top_n = meta.get("unfreeze_top_n", 2)
            aux_hidden_dim = meta.get("aux_hidden_dim", 256)
            base_model_name = meta.get("base_model", base_model_name)

        model = cls.from_base_phowhisper(
            base_model_name=base_model_name,
            unfreeze_top_n=unfreeze_top_n,
            aux_hidden_dim=aux_hidden_dim,
        )
        ckpt_path = os.path.join(save_dir, "phowhisper_fad_trainable.pt")
        state = torch.load(ckpt_path, map_location=map_location)
        missing, unexpected = model.load_state_dict(state, strict=False)
        del state
        gc.collect()
        if unexpected:
            print(f"[WARN] Unexpected keys khi nạp PhoWhisper-FAD: {unexpected[:5]}")

        if quantize_int8 and str(map_location) == "cpu":
            try:
                model = torch.ao.quantization.quantize_dynamic(
                    model, {nn.Linear}, dtype=torch.qint8
                )
                gc.collect()
                print("[AI Audio] Đã kích hoạt Dynamic INT8 Quantization cho PhoWhisper-FAD (tiết kiệm ~60% RAM CPU).")
            except Exception as q_err:
                print(f"[WARN] Không thể lượng tử hóa INT8 ({q_err}), giữ nguyên FP32.")
        return model


if __name__ == "__main__":
    # Kiểm thử nhanh kiến trúc (Unit Test hình dạng Tensor với mô hình nhỏ ngẫu nhiên, không cần tải 967MB)
    tiny_cfg = WhisperConfig(
        d_model=64,
        encoder_layers=4,
        decoder_layers=4,
        encoder_attention_heads=4,
        decoder_attention_heads=4,
        encoder_ffn_dim=128,
        decoder_ffn_dim=128,
        num_mel_bins=80,
        max_source_positions=1500,
        max_target_positions=448,
    )
    m = PhoWhisperFAD(tiny_cfg, unfreeze_top_n=2, aux_hidden_dim=32)
    m.apply_selective_freezing(unfreeze_top_n=2)
    m.print_architecture_summary()

    dummy_mel = torch.randn(2, 80, 3000)
    dummy_labels = torch.randint(0, 100, (2, 12))
    out = m(input_features=dummy_mel, labels=dummy_labels)
    print(f"[TEST OK] ASR logits shape: {tuple(out.logits.shape)} | Aux filler logits shape: {tuple(out['aux_filler_logits'].shape)}")
    print(f"[TEST OK] Gate initial abs max (phải = 0.0): {m.ahg_block.gate.abs().max().item():.6f}")

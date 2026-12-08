"""DenseNet-121 pneumonia classification model and CPU loader."""

from __future__ import annotations

import os
import urllib.request
from pathlib import Path
from typing import Tuple

import torch
import torch.nn as nn
from torchvision import models
from torchvision.models import DenseNet121_Weights

CLASS_NAMES = ["NORMAL", "PNEUMONIA"]
DEFAULT_MODEL_PATH = Path(__file__).resolve().parent.parent / "models" / "densenet121_pneumonia.pth"


def build_pneumonia_model(pretrained_backbone: bool = True) -> nn.Module:
    """
    Build DenseNet-121 with custom classifier head:
    Linear(1024, 512) -> ReLU() -> Dropout(0.3) -> Linear(512, 2)
    """
    weights = DenseNet121_Weights.IMAGENET1K_V1 if pretrained_backbone else None
    try:
        model = models.densenet121(weights=weights)
    except Exception:
        # Offline / restricted environments without cached ImageNet weights
        model = models.densenet121(weights=None)

    in_features = model.classifier.in_features  # 1024
    model.classifier = nn.Sequential(
        nn.Linear(in_features, 512),
        nn.ReLU(),
        nn.Dropout(0.3),
        nn.Linear(512, 2),
    )
    return model


def _maybe_download_weights(model_path: Path) -> None:
    """Download trained weights from MODEL_URL if configured and missing locally."""
    model_url = os.getenv("MODEL_URL", "").strip()
    if not model_url or model_path.exists():
        return

    model_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = model_path.with_suffix(".tmp")
    try:
        urllib.request.urlretrieve(model_url, str(tmp_path))
        tmp_path.replace(model_path)
    except Exception:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)


def load_model(
    model_path: str | Path | None = None,
) -> Tuple[nn.Module, torch.device, bool, bool, float]:
    """
    Load the DenseNet-121 model once on CPU for inference.
    Returns (model, device, weights_loaded, demo_mode, threshold).
    """
    cpu_count = os.cpu_count() or 4
    torch.set_num_threads(min(4, max(1, cpu_count)))

    device = torch.device("cpu")
    target_path = Path(model_path) if model_path else DEFAULT_MODEL_PATH
    _maybe_download_weights(target_path)

    weights_loaded = False
    demo_mode = True
    threshold = 0.5

    if target_path.exists():
        model = build_pneumonia_model(pretrained_backbone=False)
        checkpoint = torch.load(str(target_path), map_location=device)
        if isinstance(checkpoint, dict) and "model_state_dict" in checkpoint:
            state_dict = checkpoint["model_state_dict"]
            threshold = float(checkpoint.get("optimal_threshold", 0.5))
        else:
            state_dict = checkpoint
        model.load_state_dict(state_dict)
        weights_loaded = True
        demo_mode = False
    else:
        model = build_pneumonia_model(pretrained_backbone=True)

    model.to(device)
    model.eval()
    return model, device, weights_loaded, demo_mode, threshold

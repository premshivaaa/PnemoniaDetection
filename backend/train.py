"""End-to-end DenseNet-121 training, two-stage fine-tuning, and test evaluation script."""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path
from typing import Dict, List, Tuple

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import torch
import torch.nn as nn
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.model_selection import StratifiedShuffleSplit
from torch.utils.data import DataLoader, Subset
from torchvision import datasets

from app.dataset import get_eval_transform, get_train_transform
from app.model import build_pneumonia_model

DEFAULT_DATA_DIR = Path(__file__).resolve().parent / "data" / "chest_xray"
MODELS_DIR = Path(__file__).resolve().parent / "models"


def build_dataloaders(
    data_dir: Path, batch_size: int, num_workers: int
) -> Tuple[Dict[str, DataLoader], Dict[str, int], torch.Tensor]:
    """
    Build train, val, test DataLoaders.
    If Kaggle's `val/` split is tiny (< 100 images), carve out a 12% stratified
    validation split from `train/` so checkpointing and LR scheduling are reliable.
    Also returns inverse-frequency class weights for CrossEntropyLoss.
    """
    train_full_aug = datasets.ImageFolder(
        root=str(data_dir / "train"), transform=get_train_transform()
    )
    train_full_eval = datasets.ImageFolder(
        root=str(data_dir / "train"), transform=get_eval_transform()
    )
    val_folder = datasets.ImageFolder(
        root=str(data_dir / "val"), transform=get_eval_transform()
    )
    test_folder = datasets.ImageFolder(
        root=str(data_dir / "test"), transform=get_eval_transform()
    )

    targets = train_full_aug.targets
    if len(val_folder) < 100:
        splitter = StratifiedShuffleSplit(n_splits=1, test_size=0.12, random_state=42)
        train_idx, val_idx = next(splitter.split(range(len(targets)), targets))
        train_ds = Subset(train_full_aug, train_idx.tolist())
        val_ds = Subset(train_full_eval, val_idx.tolist())
        train_targets = [targets[i] for i in train_idx]
    else:
        train_ds = train_full_aug
        val_ds = val_folder
        train_targets = targets

    # Inverse-frequency class weights (normalized so mean weight = 1.0)
    counts = torch.bincount(torch.tensor(train_targets, dtype=torch.long), minlength=2).float()
    raw_weights = counts.sum() / (2.0 * counts.clamp(min=1.0))
    class_weights = raw_weights / raw_weights.mean()

    loaders = {
        "train": DataLoader(
            train_ds, batch_size=batch_size, shuffle=True, num_workers=num_workers
        ),
        "val": DataLoader(
            val_ds, batch_size=batch_size, shuffle=False, num_workers=num_workers
        ),
        "test": DataLoader(
            test_folder, batch_size=batch_size, shuffle=False, num_workers=num_workers
        ),
    }
    sizes = {"train": len(train_ds), "val": len(val_ds), "test": len(test_folder)}
    return loaders, sizes, class_weights


def evaluate_loader(
    model: nn.Module,
    loader: DataLoader,
    criterion: nn.Module,
    device: torch.device,
) -> Dict[str, float]:
    model.eval()
    running_loss = 0.0
    all_preds: List[int] = []
    all_labels: List[int] = []

    with torch.no_grad():
        for inputs, labels in loader:
            inputs = inputs.to(device)
            labels = labels.to(device)
            outputs = model(inputs)
            loss = criterion(outputs, labels)
            running_loss += loss.item() * inputs.size(0)
            preds = torch.argmax(outputs, dim=1)
            all_preds.extend(preds.cpu().tolist())
            all_labels.extend(labels.cpu().tolist())

    total = max(1, len(all_labels))
    return {
        "loss": running_loss / total,
        "accuracy": float(accuracy_score(all_labels, all_preds)),
        "precision": float(precision_score(all_labels, all_preds, zero_division=0)),
        "recall": float(recall_score(all_labels, all_preds, zero_division=0)),
        "f1_score": float(f1_score(all_labels, all_preds, zero_division=0)),
    }


def save_training_history_plot(history: Dict[str, List[float]], out_path: Path) -> None:
    epochs = range(1, len(history["train_loss"]) + 1)
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.8), dpi=150)

    ax1.plot(epochs, history["train_loss"], label="Train Loss", marker="o", linewidth=2)
    ax1.plot(epochs, history["val_loss"], label="Val Loss", marker="s", linewidth=2)
    ax1.set_title("Training vs. Validation Loss")
    ax1.set_xlabel("Epoch")
    ax1.set_ylabel("Cross-Entropy Loss")
    ax1.grid(True, alpha=0.3)
    ax1.legend()

    ax2.plot(epochs, history["train_acc"], label="Train Accuracy", marker="o", linewidth=2)
    ax2.plot(epochs, history["val_acc"], label="Val Accuracy", marker="s", linewidth=2)
    ax2.set_title("Training vs. Validation Accuracy")
    ax2.set_xlabel("Epoch")
    ax2.set_ylabel("Accuracy")
    ax2.grid(True, alpha=0.3)
    ax2.legend()

    plt.tight_layout()
    fig.savefig(str(out_path))
    plt.close(fig)


def run_epoch(
    model: nn.Module,
    loader: DataLoader,
    criterion: nn.Module,
    optimizer: torch.optim.Optimizer,
    device: torch.device,
) -> Tuple[float, float]:
    model.train()
    running_loss = 0.0
    correct = 0
    total = 0

    for inputs, labels in loader:
        inputs = inputs.to(device)
        labels = labels.to(device)

        optimizer.zero_grad()
        outputs = model(inputs)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()

        running_loss += loss.item() * inputs.size(0)
        preds = torch.argmax(outputs, dim=1)
        correct += int((preds == labels).sum().item())
        total += labels.size(0)

    return running_loss / max(1, total), correct / max(1, total)


def train(
    data_dir: Path,
    warmup_epochs: int,
    finetune_epochs: int,
    batch_size: int,
    lr: float,
    num_workers: int,
) -> None:
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Training DenseNet-121 on device: {device}", flush=True)

    loaders, sizes, class_weights = build_dataloaders(
        data_dir, batch_size=batch_size, num_workers=num_workers
    )
    print(f"Dataset sizes: {sizes} | Class weights: {class_weights.tolist()}", flush=True)

    model = build_pneumonia_model(pretrained_backbone=True).to(device)
    criterion = nn.CrossEntropyLoss(weight=class_weights.to(device))

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    best_ckpt_path = MODELS_DIR / "densenet121_pneumonia.pth"
    best_val_acc = -1.0

    history: Dict[str, List[float]] = {
        "train_loss": [],
        "val_loss": [],
        "train_acc": [],
        "val_acc": [],
    }

    total_epochs = warmup_epochs + finetune_epochs

    # Stage 1: Warmup classifier head with frozen DenseNet-121 backbone
    if warmup_epochs > 0:
        print("\n--- Stage 1: Classifier Head Warmup (Frozen Backbone) ---", flush=True)
        for param in model.features.parameters():
            param.requires_grad = False
        optimizer = torch.optim.Adam(model.classifier.parameters(), lr=lr * 5.0)

        for epoch in range(1, warmup_epochs + 1):
            t0 = time.perf_counter()
            train_loss, train_acc = run_epoch(
                model, loaders["train"], criterion, optimizer, device
            )
            val_metrics = evaluate_loader(model, loaders["val"], criterion, device)
            val_loss, val_acc = val_metrics["loss"], val_metrics["accuracy"]

            history["train_loss"].append(round(train_loss, 4))
            history["val_loss"].append(round(val_loss, 4))
            history["train_acc"].append(round(train_acc, 4))
            history["val_acc"].append(round(val_acc, 4))

            print(
                f"Epoch [{epoch}/{total_epochs}] ({time.perf_counter() - t0:.1f}s) "
                f"Train Loss: {train_loss:.4f} Acc: {train_acc:.4f} | "
                f"Val Loss: {val_loss:.4f} Acc: {val_acc:.4f}",
                flush=True,
            )

            if val_acc >= best_val_acc:
                best_val_acc = val_acc
                torch.save(
                    {
                        "epoch": epoch,
                        "model_state_dict": model.state_dict(),
                        "val_accuracy": best_val_acc,
                    },
                    str(best_ckpt_path),
                )
                print(f"  -> Saved best checkpoint (val_acc={best_val_acc:.4f})", flush=True)

    # Stage 2: Fine-tune denseblock4 + norm5 + classifier with differential LR
    if finetune_epochs > 0:
        print("\n--- Stage 2: Fine-Tuning denseblock4 + norm5 + Classifier ---", flush=True)
        for name, param in model.features.named_parameters():
            if "denseblock4" in name or "norm5" in name:
                param.requires_grad = True
            else:
                param.requires_grad = False

        backbone_params = [
            p for n, p in model.features.named_parameters() if p.requires_grad
        ]
        optimizer = torch.optim.Adam(
            [
                {"params": backbone_params, "lr": lr * 0.5},
                {"params": model.classifier.parameters(), "lr": lr},
            ]
        )
        scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
            optimizer, mode="max", factor=0.5, patience=1
        )

        for i in range(1, finetune_epochs + 1):
            epoch = warmup_epochs + i
            t0 = time.perf_counter()
            train_loss, train_acc = run_epoch(
                model, loaders["train"], criterion, optimizer, device
            )
            val_metrics = evaluate_loader(model, loaders["val"], criterion, device)
            val_loss, val_acc = val_metrics["loss"], val_metrics["accuracy"]
            scheduler.step(val_acc)

            history["train_loss"].append(round(train_loss, 4))
            history["val_loss"].append(round(val_loss, 4))
            history["train_acc"].append(round(train_acc, 4))
            history["val_acc"].append(round(val_acc, 4))

            print(
                f"Epoch [{epoch}/{total_epochs}] ({time.perf_counter() - t0:.1f}s) "
                f"Train Loss: {train_loss:.4f} Acc: {train_acc:.4f} | "
                f"Val Loss: {val_loss:.4f} Acc: {val_acc:.4f}",
                flush=True,
            )

            if val_acc >= best_val_acc:
                best_val_acc = val_acc
                torch.save(
                    {
                        "epoch": epoch,
                        "model_state_dict": model.state_dict(),
                        "val_accuracy": best_val_acc,
                    },
                    str(best_ckpt_path),
                )
                print(f"  -> Saved best checkpoint (val_acc={best_val_acc:.4f})", flush=True)

    # Load best checkpoint for final test evaluation
    checkpoint = torch.load(str(best_ckpt_path), map_location=device)
    model.load_state_dict(checkpoint["model_state_dict"])
    test_metrics = evaluate_loader(model, loaders["test"], criterion, device)

    metrics_payload = {
        "accuracy": round(test_metrics["accuracy"], 4),
        "precision": round(test_metrics["precision"], 4),
        "recall": round(test_metrics["recall"], 4),
        "f1_score": round(test_metrics["f1_score"], 4),
        "best_val_accuracy": round(best_val_acc, 4),
        "epochs": total_epochs,
        "history": history,
    }
    (MODELS_DIR / "metrics.json").write_text(json.dumps(metrics_payload, indent=2), encoding="utf-8")
    save_training_history_plot(history, MODELS_DIR / "training_history.png")

    print("\nTest evaluation complete:", json.dumps(metrics_payload, indent=2), flush=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train & Fine-Tune DenseNet-121 for Pneumonia")
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA_DIR)
    parser.add_argument("--warmup-epochs", type=int, default=2)
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument("--num-workers", type=int, default=0)
    args = parser.parse_args()

    train(
        data_dir=args.data_dir,
        warmup_epochs=args.warmup_epochs,
        finetune_epochs=args.epochs,
        batch_size=args.batch_size,
        lr=args.lr,
        num_workers=args.num_workers,
    )


if __name__ == "__main__":
    main()

"""Stage 3 deeper fine-tuning (denseblock3 + denseblock4 + norm5 + classifier) + threshold calibration."""

from __future__ import annotations

import json
import time
from pathlib import Path

import torch
import torch.nn as nn
from sklearn.metrics import accuracy_score, balanced_accuracy_score, f1_score, precision_score, recall_score

from app.model import load_model
from train import MODELS_DIR, build_dataloaders, evaluate_loader, run_epoch, save_training_history_plot


def main() -> None:
    data_dir = Path(__file__).resolve().parent / "data" / "chest_xray"
    ckpt_path = MODELS_DIR / "densenet121_pneumonia.pth"
    metrics_path = MODELS_DIR / "metrics.json"

    model, device, weights_loaded, _demo, _th = load_model(ckpt_path)
    assert weights_loaded, "Expected trained checkpoint to exist before deeper fine-tuning."

    loaders, sizes, class_weights = build_dataloaders(data_dir, batch_size=32, num_workers=0)
    # Slightly soften class weights + add label smoothing to reduce false positives
    soft_weights = (0.7 * class_weights + 0.3 * torch.ones_like(class_weights)).to(device)
    criterion = nn.CrossEntropyLoss(weight=soft_weights, label_smoothing=0.05)

    # Unfreeze denseblock3 + denseblock4 + norm5 + classifier
    for name, param in model.features.named_parameters():
        param.requires_grad = any(k in name for k in ("denseblock3", "denseblock4", "norm5"))

    backbone_params = [p for p in model.features.parameters() if p.requires_grad]
    optimizer = torch.optim.AdamW(
        [
            {"params": backbone_params, "lr": 2.5e-5, "weight_decay": 1e-4},
            {"params": model.classifier.parameters(), "lr": 6e-5, "weight_decay": 1e-4},
        ]
    )
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=2)

    existing_metrics = json.loads(metrics_path.read_text(encoding="utf-8"))
    history = existing_metrics["history"]
    best_val_acc = float(existing_metrics.get("best_val_accuracy", 0.0))

    print("--- Stage 3: Deeper Fine-Tuning (denseblock3+4 + norm5 + classifier) ---", flush=True)
    for i in range(1, 3):
        t0 = time.perf_counter()
        train_loss, train_acc = run_epoch(model, loaders["train"], criterion, optimizer, device)
        val_metrics = evaluate_loader(model, loaders["val"], criterion, device)
        val_loss, val_acc = val_metrics["loss"], val_metrics["accuracy"]
        scheduler.step()

        history["train_loss"].append(round(train_loss, 4))
        history["val_loss"].append(round(val_loss, 4))
        history["train_acc"].append(round(train_acc, 4))
        history["val_acc"].append(round(val_acc, 4))

        print(
            f"Fine-Tune Epoch [{i}/2] ({time.perf_counter() - t0:.1f}s) "
            f"Train Loss: {train_loss:.4f} Acc: {train_acc:.4f} | "
            f"Val Loss: {val_loss:.4f} Acc: {val_acc:.4f}",
            flush=True,
        )

        if val_acc >= best_val_acc:
            best_val_acc = val_acc
            torch.save(
                {
                    "epoch": len(history["train_loss"]),
                    "model_state_dict": model.state_dict(),
                    "val_accuracy": best_val_acc,
                },
                str(ckpt_path),
            )
            print(f"  -> Saved improved checkpoint (val_acc={best_val_acc:.4f})", flush=True)

    # Reload best checkpoint and calibrate decision threshold on validation set
    best_ckpt = torch.load(str(ckpt_path), map_location=device)
    model.load_state_dict(best_ckpt["model_state_dict"])
    model.eval()

    val_probs, val_labels = [], []
    with torch.no_grad():
        for x, y in loaders["val"]:
            p = torch.softmax(model(x.to(device)), dim=1)[:, 1]
            val_probs.extend(p.cpu().tolist())
            val_labels.extend(y.tolist())

    best_th = 0.5
    best_score = -1.0
    for th in [0.45, 0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80]:
        preds = [1 if p >= th else 0 for p in val_probs]
        score = 0.5 * balanced_accuracy_score(val_labels, preds) + 0.5 * f1_score(val_labels, preds)
        if score > best_score:
            best_score = score
            best_th = th

    best_ckpt["optimal_threshold"] = best_th
    torch.save(best_ckpt, str(ckpt_path))

    # Final evaluation on test set using calibrated threshold
    test_probs, test_labels = [], []
    with torch.no_grad():
        for x, y in loaders["test"]:
            p = torch.softmax(model(x.to(device)), dim=1)[:, 1]
            test_probs.extend(p.cpu().tolist())
            test_labels.extend(y.tolist())

    test_preds = [1 if p >= best_th else 0 for p in test_probs]
    metrics_payload = {
        "accuracy": round(float(accuracy_score(test_labels, test_preds)), 4),
        "precision": round(float(precision_score(test_labels, test_preds, zero_division=0)), 4),
        "recall": round(float(recall_score(test_labels, test_preds, zero_division=0)), 4),
        "f1_score": round(float(f1_score(test_labels, test_preds, zero_division=0)), 4),
        "best_val_accuracy": round(best_val_acc, 4),
        "optimal_threshold": best_th,
        "epochs": len(history["train_loss"]),
        "history": history,
    }
    metrics_path.write_text(json.dumps(metrics_payload, indent=2), encoding="utf-8")
    save_training_history_plot(history, MODELS_DIR / "training_history.png")
    print("\nFinal Fine-Tuned Test Metrics:", json.dumps(metrics_payload, indent=2), flush=True)


if __name__ == "__main__":
    main()

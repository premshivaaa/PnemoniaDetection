"""Dataset and image preprocessing transforms for Chest X-Ray Pneumonia."""

from __future__ import annotations

from pathlib import Path
from typing import Dict, Tuple

from torch.utils.data import DataLoader
from torchvision import datasets, transforms

IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]
IMAGE_SIZE = (224, 224)


def get_train_transform() -> transforms.Compose:
    """Return training transform with augmentation to prevent overfitting."""
    return transforms.Compose(
        [
            transforms.Resize(IMAGE_SIZE),
            transforms.RandomHorizontalFlip(p=0.5),
            transforms.RandomRotation(degrees=15),
            transforms.ColorJitter(brightness=0.2, contrast=0.2),
            transforms.ToTensor(),
            transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
        ]
    )


def get_eval_transform() -> transforms.Compose:
    """Return deterministic transform for validation, testing, and inference."""
    return transforms.Compose(
        [
            transforms.Resize(IMAGE_SIZE),
            transforms.Lambda(lambda img: img.convert("RGB")),
            transforms.ToTensor(),
            transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
        ]
    )


def create_dataloaders(
    data_dir: str | Path,
    batch_size: int = 32,
    num_workers: int = 2,
) -> Tuple[Dict[str, DataLoader], Dict[str, int]]:
    """
    Create train, val, and test DataLoaders for the Kaggle Chest X-Ray dataset:
    `data_dir/{train,val,test}/{NORMAL,PNEUMONIA}/`
    """
    root = Path(data_dir)
    if not root.exists():
        raise FileNotFoundError(
            f"Dataset directory not found: {root}. "
            "Expected Kaggle Chest X-Ray structure: {train,val,test}/{NORMAL,PNEUMONIA}/"
        )

    split_transforms = {
        "train": get_train_transform(),
        "val": get_eval_transform(),
        "test": get_eval_transform(),
    }

    loaders: Dict[str, DataLoader] = {}
    dataset_sizes: Dict[str, int] = {}

    for split, transform in split_transforms.items():
        split_dir = root / split
        if not split_dir.exists():
            raise FileNotFoundError(f"Missing dataset split directory: {split_dir}")

        ds = datasets.ImageFolder(root=str(split_dir), transform=transform)
        loaders[split] = DataLoader(
            ds,
            batch_size=batch_size,
            shuffle=(split == "train"),
            num_workers=num_workers,
            pin_memory=False,
        )
        dataset_sizes[split] = len(ds)

    return loaders, dataset_sizes

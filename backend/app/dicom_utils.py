"""Image and native DICOM (.dcm) parsing utilities."""

from __future__ import annotations

import io
from typing import Any, Dict, Optional, Tuple

import numpy as np
import pydicom
from PIL import Image

try:
    from pydicom.pixel_data_handlers.util import apply_voi_lut
except ImportError:  # pragma: no cover - fallback for older pydicom
    apply_voi_lut = None  # type: ignore[assignment]


SUPPORTED_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg"}
SUPPORTED_DICOM_EXTENSIONS = {".dcm"}


class UnsupportedFileError(ValueError):
    """Raised when an uploaded file cannot be decoded as a supported image or DICOM."""


def _normalize_to_uint8(arr: np.ndarray) -> np.ndarray:
    """Normalize a 2D float array to 8-bit [0, 255] using 1st-99th percentile scaling."""
    arr = arr.astype(np.float32)
    p1, p99 = np.percentile(arr, (1.0, 99.0))
    if p99 > p1:
        arr = np.clip(arr, p1, p99)
        arr = (arr - p1) / (p99 - p1)
    else:
        min_val = float(np.min(arr))
        max_val = float(np.max(arr))
        if max_val > min_val:
            arr = (arr - min_val) / (max_val - min_val)
        else:
            arr = np.zeros_like(arr, dtype=np.float32)
    return (arr * 255.0).clip(0, 255).astype(np.uint8)


def _apply_windowing(arr: np.ndarray, ds: pydicom.Dataset) -> np.ndarray:
    """Apply VOI LUT or WindowCenter/WindowWidth if available, else percentile scaling."""
    if apply_voi_lut is not None:
        try:
            voiced = apply_voi_lut(arr, ds)
            return _normalize_to_uint8(np.asarray(voiced, dtype=np.float32))
        except Exception:
            pass

    wc = getattr(ds, "WindowCenter", None)
    ww = getattr(ds, "WindowWidth", None)
    if wc is not None and ww is not None:
        try:
            center = float(wc[0] if isinstance(wc, (list, pydicom.multival.MultiValue)) else wc)
            width = float(ww[0] if isinstance(ww, (list, pydicom.multival.MultiValue)) else ww)
            if width > 0:
                low = center - width / 2.0
                high = center + width / 2.0
                windowed = np.clip(arr, low, high)
                windowed = (windowed - low) / (high - low) * 255.0
                return windowed.clip(0, 255).astype(np.uint8)
        except Exception:
            pass

    return _normalize_to_uint8(arr)


def extract_safe_dicom_metadata(ds: pydicom.Dataset) -> Dict[str, Any]:
    """Extract only safe, non-PII technical metadata from a DICOM dataset."""
    def _clean(val: Any) -> Optional[str]:
        if val is None:
            return None
        text = str(val).strip()
        return text if text else None

    rows = getattr(ds, "Rows", None)
    cols = getattr(ds, "Columns", None)
    return {
        "Modality": _clean(getattr(ds, "Modality", None)),
        "BodyPartExamined": _clean(getattr(ds, "BodyPartExamined", None)),
        "ViewPosition": _clean(getattr(ds, "ViewPosition", None)),
        "Rows": int(rows) if rows is not None else None,
        "Columns": int(cols) if cols is not None else None,
        "PhotometricInterpretation": _clean(getattr(ds, "PhotometricInterpretation", None)),
    }


def parse_dicom_bytes(file_bytes: bytes) -> Tuple[Image.Image, Dict[str, Any]]:
    """Decode a .dcm byte payload into an RGB PIL Image and safe technical metadata."""
    try:
        ds = pydicom.dcmread(io.BytesIO(file_bytes), force=True)
    except Exception as exc:
        raise UnsupportedFileError(f"Invalid DICOM file: {exc}") from exc

    if not hasattr(ds, "PixelData"):
        raise UnsupportedFileError("DICOM file does not contain PixelData.")

    try:
        pixel_array = ds.pixel_array
    except Exception as exc:
        ts_uid = getattr(getattr(ds, "file_meta", None), "TransferSyntaxUID", "unknown")
        raise UnsupportedFileError(
            f"Unable to decode DICOM pixel data (TransferSyntaxUID: {ts_uid}). "
            "Compressed DICOMs may require pylibjpeg or gdcm."
        ) from exc

    arr = np.asarray(pixel_array, dtype=np.float32)

    # Handle multi-frame or multi-channel DICOMs gracefully
    if arr.ndim == 3:
        if arr.shape[-1] in (3, 4):
            # RGB/RGBA DICOM
            rgb_uint8 = _normalize_to_uint8(arr[..., :3])
            return Image.fromarray(rgb_uint8).convert("RGB"), extract_safe_dicom_metadata(ds)
        # Multi-frame grayscale: take middle frame
        arr = arr[arr.shape[0] // 2]
    elif arr.ndim > 3:
        arr = arr.reshape(-1, arr.shape[-2], arr.shape[-1])[0]

    slope = float(getattr(ds, "RescaleSlope", 1.0) or 1.0)
    intercept = float(getattr(ds, "RescaleIntercept", 0.0) or 0.0)
    arr = arr * slope + intercept

    photometric = str(getattr(ds, "PhotometricInterpretation", "")).upper().strip()
    uint8_img = _apply_windowing(arr, ds)

    if photometric == "MONOCHROME1":
        uint8_img = 255 - uint8_img

    pil_img = Image.fromarray(uint8_img, mode="L").convert("RGB")
    metadata = extract_safe_dicom_metadata(ds)
    return pil_img, metadata


def load_medical_image(
    file_bytes: bytes, filename: str
) -> Tuple[Image.Image, Optional[Dict[str, Any]]]:
    """
    Load either a standard image (.png, .jpg, .jpeg) or DICOM (.dcm)
    and return (RGB PIL Image, optional DICOM metadata dict).
    """
    lower_name = (filename or "").lower().strip()
    ext = "." + lower_name.rsplit(".", 1)[-1] if "." in lower_name else ""

    if ext in SUPPORTED_DICOM_EXTENSIONS:
        return parse_dicom_bytes(file_bytes)

    if ext in SUPPORTED_IMAGE_EXTENSIONS:
        try:
            img = Image.open(io.BytesIO(file_bytes))
            img.load()
            return img.convert("RGB"), None
        except Exception as exc:
            raise UnsupportedFileError(f"Could not decode image file: {exc}") from exc

    raise UnsupportedFileError(
        f"Unsupported file format '{ext or 'unknown'}'. "
        "Supported formats: .png, .jpg, .jpeg, .dcm"
    )

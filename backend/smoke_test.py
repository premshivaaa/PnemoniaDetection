"""End-to-end smoke test for PulmoVision AI backend + sample X-ray generator."""

from __future__ import annotations

import io
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import pydicom
from pydicom.dataset import FileDataset, FileMetaDataset
from pydicom.uid import ExplicitVRLittleEndian, SecondaryCaptureImageStorage

from app.dicom_utils import load_medical_image
from app.gradcam import run_gradcam_analysis
from app.lung_3d import generate_lung_3d_payload
from app.main import app
from app.model import load_model
from app.recommendations import generate_recommendations
from app.report import generate_pdf_report


def create_synthetic_xray(pneumonia: bool = False, size: int = 384) -> Image.Image:
    """Create a synthetic chest radiograph PNG for testing and sample buttons."""
    img = Image.new("L", (size, size), color=18)
    draw = ImageDraw.Draw(img)

    # Ribcage / mediastinum silhouette
    draw.ellipse([size * 0.14, size * 0.12, size * 0.47, size * 0.85], fill=55)
    draw.ellipse([size * 0.53, size * 0.12, size * 0.86, size * 0.85], fill=55)
    # Spine / mediastinum
    draw.rectangle([size * 0.45, size * 0.08, size * 0.55, size * 0.90], fill=175)

    # Subtle rib arcs
    for i in range(6):
        y = size * (0.20 + i * 0.10)
        draw.arc([size * 0.12, y, size * 0.88, y + size * 0.16], 190, 350, fill=115, width=3)

    if pneumonia:
        # Focal lower-right lung consolidation opacity
        draw.ellipse([size * 0.18, size * 0.50, size * 0.42, size * 0.76], fill=195)
        draw.ellipse([size * 0.22, size * 0.55, size * 0.38, size * 0.72], fill=225)

    img = img.filter(ImageFilter.GaussianBlur(radius=3.0))
    return img.convert("RGB")


def create_synthetic_dicom_bytes(width: int = 128, height: int = 128) -> bytes:
    """Create an in-memory valid MONOCHROME1 DICOM (.dcm) file."""
    file_meta = FileMetaDataset()
    file_meta.MediaStorageSOPClassUID = SecondaryCaptureImageStorage
    file_meta.MediaStorageSOPInstanceUID = pydicom.uid.generate_uid()
    file_meta.TransferSyntaxUID = ExplicitVRLittleEndian

    ds = FileDataset("synthetic.dcm", {}, file_meta=file_meta, preamble=b"\x00" * 128)
    ds.Modality = "CR"
    ds.BodyPartExamined = "CHEST"
    ds.ViewPosition = "PA"
    ds.Rows = height
    ds.Columns = width
    ds.SamplesPerPixel = 1
    ds.PhotometricInterpretation = "MONOCHROME1"
    ds.BitsAllocated = 16
    ds.BitsStored = 12
    ds.HighBit = 11
    ds.PixelRepresentation = 0
    ds.RescaleSlope = 1.0
    ds.RescaleIntercept = 0.0

    yy, xx = np.mgrid[0:height, 0:width]
    arr = (((xx - width / 2) ** 2 + (yy - height / 2) ** 2) < (width * 0.32) ** 2).astype(np.uint16) * 1800 + 200
    ds.PixelData = arr.tobytes()

    buf = io.BytesIO()
    pydicom.dcmwrite(buf, ds, enforce_file_format=True)
    return buf.getvalue()


def main() -> None:
    # 1. Generate sample X-rays in frontend/public/samples/ only if missing
    samples_dir = Path(__file__).resolve().parent.parent / "frontend" / "public" / "samples"
    samples_dir.mkdir(parents=True, exist_ok=True)
    normal_img = create_synthetic_xray(pneumonia=False)
    pneumonia_img = create_synthetic_xray(pneumonia=True)
    if not (samples_dir / "normal_sample.png").exists():
        normal_img.save(samples_dir / "normal_sample.png")
    if not (samples_dir / "pneumonia_sample.png").exists():
        pneumonia_img.save(samples_dir / "pneumonia_sample.png")
    print(f"[OK] Verified sample radiographs in {samples_dir}")

    # 2. Load DenseNet-121 on CPU
    model, device, weights_loaded, demo_mode, _ = load_model()
    print(f"[OK] Model loaded on {device} (weights_loaded={weights_loaded}, demo_mode={demo_mode})")

    # 3. Grad-CAM + 3D lung + recommendations on PNG
    gradcam_res, cam_2d = run_gradcam_analysis(model, device, pneumonia_img, opacity=0.45)
    assert gradcam_res["prediction"] in {"NORMAL", "PNEUMONIA"}
    assert "original_base64" in gradcam_res["images"]
    assert "heatmap_base64" in gradcam_res["images"]
    assert "overlay_base64" in gradcam_res["images"]
    print(
        f"[OK] Grad-CAM & DenseNet-121 CPU pass: pred={gradcam_res['prediction']}, "
        f"conf={gradcam_res['confidence']}%, severity={gradcam_res['severity']}"
    )

    lung_3d = generate_lung_3d_payload(cam_2d)
    assert "right_lung" in lung_3d and "left_lung" in lung_3d
    assert "airways" in lung_3d and "hotspots" in lung_3d
    assert len(lung_3d["left_lung"]["x"]) == 52
    print("[OK] 3D lung + airway surface payload generated")

    recs = generate_recommendations(
        str(gradcam_res["prediction"]),
        float(gradcam_res["confidence"]),
        str(gradcam_res["severity"]),
        gradcam_res["damage_breakdown"],  # type: ignore[arg-type]
    )
    assert len(recs) >= 2
    print(f"[OK] Recommendations generated ({len(recs)} items)")

    # 4. Synthetic DICOM parsing
    dcm_bytes = create_synthetic_dicom_bytes()
    dcm_pil, dcm_meta = load_medical_image(dcm_bytes, "chest_pa.dcm")
    assert dcm_pil.mode == "RGB"
    assert dcm_meta is not None and dcm_meta["Modality"] == "CR"
    print(f"[OK] DICOM (.dcm) parsed cleanly: {dcm_meta}")

    # 5. PDF medical report generation
    pdf_bytes = generate_pdf_report(
        {
            "analysis_id": "smoke-test-001",
            "prediction": gradcam_res["prediction"],
            "confidence": gradcam_res["confidence"],
            "severity": gradcam_res["severity"],
            "inference_time_sec": 1.25,
            "damage_breakdown": gradcam_res["damage_breakdown"],
            "images": gradcam_res["images"],
            "recommendations": recs,
            "dicom_metadata": dcm_meta,
            "demo_mode": demo_mode,
        }
    )
    assert pdf_bytes.startswith(b"%PDF-") and len(pdf_bytes) > 1000
    print(f"[OK] PDF report generated ({len(pdf_bytes)} bytes)")

    # 6. Verify FastAPI routes registered
    route_paths = {r.path for r in app.routes}
    for expected in ["/health", "/api/analyze", "/api/report", "/api/metrics"]:
        assert expected in route_paths, f"Missing route: {expected}"
    print("[OK] All FastAPI routes verified")
    print("\nALL BACKEND SMOKE TESTS PASSED!")


if __name__ == "__main__":
    main()

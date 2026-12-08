"""FastAPI application for PulmoVision AI — Pneumonia Detection & 3D Grad-CAM."""

from __future__ import annotations

import base64
import json
import os
import time
import uuid
from collections import OrderedDict
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import Body, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from app.dicom_utils import UnsupportedFileError, load_medical_image
from app.gradcam import run_gradcam_analysis
from app.lung_3d import generate_lung_3d_payload
from app.model import load_model
from app.recommendations import generate_recommendations
from app.report import generate_pdf_report

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
MAX_CACHED_ANALYSES = 64

app_state: Dict[str, Any] = {
    "model": None,
    "device": None,
    "weights_loaded": False,
    "demo_mode": True,
    "threshold": 0.5,
    "analysis_cache": OrderedDict(),
}


@asynccontextmanager
async def lifespan(app: FastAPI):
    model, device, weights_loaded, demo_mode, threshold = load_model()
    app_state["model"] = model
    app_state["device"] = device
    app_state["weights_loaded"] = weights_loaded
    app_state["demo_mode"] = demo_mode
    app_state["threshold"] = threshold
    yield
    app_state["analysis_cache"].clear()


app = FastAPI(
    title="PulmoVision AI API",
    description="AI-Powered Chest X-Ray Pneumonia Detection, Grad-CAM, DICOM & 3D Lung Visualization",
    version="1.0.0",
    lifespan=lifespan,
)

raw_origins = os.getenv("ALLOWED_ORIGINS", "*").strip()
allowed_origins = (
    ["*"]
    if raw_origins == "*"
    else [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=(allowed_origins != ["*"]),
    allow_methods=["*"],
    allow_headers=["*"],
)


def _cache_analysis(analysis_id: str, payload: Dict[str, Any]) -> None:
    cache: OrderedDict[str, Dict[str, Any]] = app_state["analysis_cache"]
    cache[analysis_id] = payload
    cache.move_to_end(analysis_id)
    while len(cache) > MAX_CACHED_ANALYSES:
        cache.popitem(last=False)


@app.get("/health")
async def health_check() -> Dict[str, Any]:
    return {
        "status": "ok",
        "device": str(app_state["device"] or "cpu"),
        "weights_loaded": bool(app_state["weights_loaded"]),
        "demo_mode": bool(app_state["demo_mode"]),
    }


@app.post("/api/analyze")
async def analyze_xray(
    file: UploadFile = File(...),
    opacity: float = Form(0.45),
) -> Dict[str, Any]:
    if app_state["model"] is None:
        raise HTTPException(status_code=503, detail="Model is not initialized.")

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        pil_image, dicom_metadata = load_medical_image(file_bytes, file.filename or "")
    except UnsupportedFileError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    start_time = time.perf_counter()
    gradcam_result, cam_2d = run_gradcam_analysis(
        model=app_state["model"],
        device=app_state["device"],
        pil_image=pil_image,
        opacity=opacity,
        threshold=float(app_state.get("threshold", 0.5)),
    )
    lung_3d = generate_lung_3d_payload(cam_2d)
    inference_time_sec = round(time.perf_counter() - start_time, 3)

    prediction = str(gradcam_result["prediction"])
    confidence = float(gradcam_result["confidence"])
    severity = str(gradcam_result["severity"])
    damage_breakdown = gradcam_result["damage_breakdown"]

    recommendations = generate_recommendations(
        prediction=prediction,
        confidence=confidence,
        severity=severity,
        damage_breakdown=damage_breakdown,  # type: ignore[arg-type]
    )

    analysis_id = str(uuid.uuid4())
    response_payload: Dict[str, Any] = {
        "analysis_id": analysis_id,
        "prediction": prediction,
        "confidence": confidence,
        "severity": severity,
        "inference_time_sec": inference_time_sec,
        "damage_breakdown": damage_breakdown,
        "images": gradcam_result["images"],
        "lung_3d": lung_3d,
        "recommendations": recommendations,
        "dicom_metadata": dicom_metadata,
        "demo_mode": bool(app_state["demo_mode"]),
    }

    _cache_analysis(analysis_id, response_payload)
    return response_payload


@app.post("/api/report")
async def create_medical_report(payload: Dict[str, Any] = Body(...)) -> Response:
    analysis_id = payload.get("analysis_id")
    report_data: Optional[Dict[str, Any]] = None

    if "prediction" in payload and "damage_breakdown" in payload:
        report_data = payload
    elif analysis_id and analysis_id in app_state["analysis_cache"]:
        report_data = app_state["analysis_cache"][analysis_id]

    if report_data is None:
        raise HTTPException(
            status_code=404,
            detail="Analysis payload not found. Provide full analysis data or a valid recent analysis_id.",
        )

    pdf_bytes = generate_pdf_report(report_data)
    safe_id = str(report_data.get("analysis_id", "report"))[:8]
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="pulmovision_report_{safe_id}.pdf"'
        },
    )


@app.get("/api/metrics")
async def get_model_metrics() -> Dict[str, Any]:
    metrics_path = MODELS_DIR / "metrics.json"
    history_path = MODELS_DIR / "training_history.png"

    metrics_data: Optional[Dict[str, Any]] = None
    if metrics_path.exists():
        try:
            metrics_data = json.loads(metrics_path.read_text(encoding="utf-8"))
        except Exception:
            metrics_data = None

    history_b64: Optional[str] = None
    if history_path.exists():
        try:
            history_b64 = base64.b64encode(history_path.read_bytes()).decode("utf-8")
        except Exception:
            history_b64 = None

    return {
        "metrics_available": metrics_data is not None,
        "demo_mode": bool(app_state["demo_mode"]),
        "metrics": metrics_data
        or {
            "accuracy": None,
            "precision": None,
            "recall": None,
            "f1_score": None,
            "target_benchmarks": {
                "accuracy": 0.92,
                "precision": 0.91,
                "recall": 0.94,
                "f1_score": 0.92,
            },
        },
        "training_history_base64": history_b64,
        "architecture": {
            "backbone": "DenseNet-121 (ImageNet1K_V1)",
            "classifier": "Linear(1024, 512) -> ReLU -> Dropout(0.3) -> Linear(512, 2)",
            "optimizer": "Adam (lr=1e-4)",
            "loss": "CrossEntropyLoss",
            "scheduler": "ReduceLROnPlateau (mode='max', monitor='val_accuracy')",
        },
    }

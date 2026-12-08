"""PDF medical screening report generator using ReportLab."""

from __future__ import annotations

import base64
import io
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    Image as RLImage,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


def _decode_base64_image(b64_str: str, width: float, height: float) -> Optional[RLImage]:
    if not b64_str:
        return None
    try:
        raw = base64.b64decode(b64_str)
        bio = io.BytesIO(raw)
        img = RLImage(bio, width=width, height=height, kind="proportional")
        return img
    except Exception:
        return None


def generate_pdf_report(payload: Dict[str, Any]) -> bytes:
    """Build a professionally formatted PDF medical screening report and return bytes."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=letter,
        rightMargin=0.6 * inch,
        leftMargin=0.6 * inch,
        topMargin=0.55 * inch,
        bottomMargin=0.55 * inch,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=colors.HexColor("#475569"),
        spaceAfter=12,
    )
    section_style = ParagraphStyle(
        "SectionHeader",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=colors.HexColor("#0F172A"),
        spaceBefore=10,
        spaceAfter=6,
    )
    body_style = ParagraphStyle(
        "BodyTextCustom",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13,
        textColor=colors.HexColor("#1E293B"),
    )
    disclaimer_style = ParagraphStyle(
        "DisclaimerStyle",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=11.5,
        textColor=colors.HexColor("#7F1D1D"),
        backColor=colors.HexColor("#FEF2F2"),
        borderPadding=8,
    )

    elements: List[Any] = []

    analysis_id = str(payload.get("analysis_id", "N/A"))
    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    prediction = str(payload.get("prediction", "UNKNOWN"))
    confidence = float(payload.get("confidence", 0.0))
    severity = str(payload.get("severity", "Unknown"))
    inference_time = float(payload.get("inference_time_sec", 0.0))
    demo_mode = bool(payload.get("demo_mode", False))

    elements.append(Paragraph("PulmoVision AI — Chest X-Ray Screening Report", title_style))
    elements.append(
        Paragraph(
            f"Case ID: <b>{analysis_id}</b> &nbsp;|&nbsp; Generated: {timestamp}"
            + (" &nbsp;|&nbsp; <i>Demo Mode (Untrained Weights)</i>" if demo_mode else ""),
            subtitle_style,
        )
    )

    # Diagnostic Summary Table
    pred_color = "#DC2626" if prediction == "PNEUMONIA" else "#059669"
    summary_data = [
        ["Diagnostic Metric", "Result", "Diagnostic Metric", "Result"],
        [
            "Prediction",
            Paragraph(f"<b><font color='{pred_color}'>{prediction}</font></b>", body_style),
            "Confidence",
            f"{confidence:.2f}%",
        ],
        [
            "Severity Level",
            severity,
            "CPU Inference Time",
            f"{inference_time:.2f} s",
        ],
    ]
    summary_table = Table(summary_data, colWidths=[1.5 * inch, 2.0 * inch, 1.5 * inch, 2.0 * inch])
    summary_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9.5),
                ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor("#F8FAFC")),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(summary_table)
    elements.append(Spacer(1, 10))

    # Tissue Damage Breakdown
    elements.append(Paragraph("Lung ROI Tissue Damage Breakdown (Grad-CAM)", section_style))
    dmg = payload.get("damage_breakdown", {}) or {}
    dmg_data = [
        ["Healthy Tissue", "Mild Damage", "Moderate Damage", "Severe Damage"],
        [
            f"{float(dmg.get('healthy_tissue', 0.0)):.1f}%",
            f"{float(dmg.get('mild_damage', 0.0)):.1f}%",
            f"{float(dmg.get('moderate_damage', 0.0)):.1f}%",
            f"{float(dmg.get('severe_damage', 0.0)):.1f}%",
        ],
    ]
    dmg_table = Table(dmg_data, colWidths=[1.75 * inch] * 4)
    dmg_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E293B")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("FONTSIZE", (0, 0), (-1, -1), 9.5),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(dmg_table)
    elements.append(Spacer(1, 10))

    # Embedded Images
    images = payload.get("images", {}) or {}
    orig_img = _decode_base64_image(str(images.get("original_base64", "")), 2.8 * inch, 2.8 * inch)
    overlay_img = _decode_base64_image(str(images.get("overlay_base64", "")), 2.8 * inch, 2.8 * inch)
    if orig_img or overlay_img:
        elements.append(Paragraph("Radiograph & Grad-CAM Explainability Overlay", section_style))
        img_row = [
            orig_img if orig_img else Paragraph("N/A", body_style),
            overlay_img if overlay_img else Paragraph("N/A", body_style),
        ]
        cap_row = ["Original Chest X-Ray", "Grad-CAM Overlay (Green = Low, Red = High Impact)"]
        img_table = Table([img_row, cap_row], colWidths=[3.5 * inch, 3.5 * inch])
        img_table.setStyle(
            TableStyle(
                [
                    ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("FONTSIZE", (0, 1), (-1, 1), 8.5),
                    ("TEXTCOLOR", (0, 1), (-1, 1), colors.HexColor("#475569")),
                    ("PADDING", (0, 0), (-1, -1), 4),
                ]
            )
        )
        elements.append(img_table)
        elements.append(Spacer(1, 8))

    # DICOM Metadata if present
    dicom_meta = payload.get("dicom_metadata")
    if isinstance(dicom_meta, dict) and any(v is not None for v in dicom_meta.values()):
        elements.append(Paragraph("Technical DICOM Metadata (De-identified)", section_style))
        meta_rows = [["Field", "Value", "Field", "Value"]]
        items = [(k, str(v) if v is not None else "—") for k, v in dicom_meta.items()]
        for i in range(0, len(items), 2):
            k1, v1 = items[i]
            k2, v2 = items[i + 1] if i + 1 < len(items) else ("", "")
            meta_rows.append([k1, v1, k2, v2])
        meta_table = Table(meta_rows, colWidths=[1.75 * inch] * 4)
        meta_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#334155")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        elements.append(meta_table)
        elements.append(Spacer(1, 8))

    # Screening Recommendations
    recs = payload.get("recommendations", []) or []
    if recs:
        elements.append(Paragraph("Automated Screening Recommendations", section_style))
        for rec in recs:
            prio = rec.get("priority", "Info")
            title = rec.get("title", "")
            detail = rec.get("detail", "")
            elements.append(
                Paragraph(f"• <b>[{prio}] {title}:</b> {detail}", body_style)
            )
            elements.append(Spacer(1, 4))

    elements.append(Spacer(1, 10))
    elements.append(
        Paragraph(
            "<b>CLINICAL DISCLAIMER:</b> This report is generated by an automated deep-learning "
            "decision-support and screening tool (DenseNet-121 + Grad-CAM). It is NOT a medical "
            "diagnosis and must not replace evaluation by a licensed radiologist or physician.",
            disclaimer_style,
        )
    )

    doc.build(elements)
    return buf.getvalue()

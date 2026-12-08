"""Rule-based clinical screening recommendation engine."""

from __future__ import annotations

from typing import Dict, List


def generate_recommendations(
    prediction: str,
    confidence: float,
    severity: str,
    damage_breakdown: Dict[str, float],
) -> List[Dict[str, str]]:
    """Generate structured, actionable screening recommendations."""
    recs: List[Dict[str, str]] = []

    if prediction == "NORMAL":
        recs.append(
            {
                "priority": "Routine",
                "title": "No Acute Parenchymal Opacity Detected",
                "detail": (
                    f"Model indicates normal lung fields ({confidence:.1f}% confidence). "
                    "Correlate with patient symptoms, vitals, and clinical history."
                ),
            }
        )
        if confidence < 75.0:
            recs.append(
                {
                    "priority": "Advisory",
                    "title": "Borderline Confidence — Radiologist Review Advised",
                    "detail": (
                        "Classification confidence is below 75%. Consider repeat PA/lateral imaging "
                        "or specialist over-read if respiratory symptoms persist."
                    ),
                }
            )
        else:
            recs.append(
                {
                    "priority": "Follow-up",
                    "title": "Standard Clinical Follow-Up",
                    "detail": (
                        "If fever, productive cough, or dyspnea are present despite a negative screen, "
                        "evaluate for early atypical infection or non-pulmonary causes."
                    ),
                }
            )
        return recs

    # PNEUMONIA detected
    if severity == "Severe":
        recs.append(
            {
                "priority": "Urgent",
                "title": "Immediate Pulmonology / Emergency Evaluation",
                "detail": (
                    f"Severe focal/multilobar Grad-CAM activation detected "
                    f"(Severe tissue index: {damage_breakdown.get('severe_damage', 0):.1f}%). "
                    "Assess SpO2, respiratory rate, blood cultures, and CURB-65 / PSI score promptly."
                ),
            }
        )
        recs.append(
            {
                "priority": "Urgent",
                "title": "Confirm with Radiologist & Consider CT Chest",
                "detail": (
                    "Obtain formal radiologist interpretation to rule out pleural effusion, "
                    "empyema, or multilobar consolidation."
                ),
            }
        )
    elif severity == "Moderate":
        recs.append(
            {
                "priority": "High",
                "title": "Prompt Physician & Radiologist Review",
                "detail": (
                    f"Moderate opacity pattern identified ({confidence:.1f}% confidence). "
                    "Correlate with CBC, CRP/procalcitonin, and pulse oximetry."
                ),
            }
        )
        recs.append(
            {
                "priority": "Clinical",
                "title": "Initiate Guideline-Directed Workup",
                "detail": (
                    "Evaluate need for empiric antimicrobial therapy based on community-acquired "
                    "vs. hospital-acquired risk factors and local antibiogram."
                ),
            }
        )
    else:  # Mild
        recs.append(
            {
                "priority": "Moderate",
                "title": "Targeted Clinical & Radiologic Correlation",
                "detail": (
                    f"Mild localized Grad-CAM activation ({confidence:.1f}% confidence). "
                    "Verify focal infiltrate against lateral chest radiograph if available."
                ),
            }
        )
        recs.append(
            {
                "priority": "Follow-up",
                "title": "Monitor Symptoms & Repeat Imaging if Unresolved",
                "detail": (
                    "Schedule clinical reassessment in 48-72 hours and consider follow-up "
                    "chest X-ray in 4-6 weeks to confirm radiographic resolution."
                ),
            }
        )

    recs.append(
        {
            "priority": "Disclaimer",
            "title": "AI Decision-Support Notice",
            "detail": (
                "Automated Grad-CAM highlights regions influencing model output and is intended "
                "for screening support only, not standalone diagnosis."
            ),
        }
    )
    return recs

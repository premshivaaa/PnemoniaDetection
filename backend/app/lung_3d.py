"""Parametric 3D dual-lung + bronchial tree surface and Grad-CAM intensity mapper for Plotly."""

from __future__ import annotations

from typing import Any, Dict, List

import cv2
import numpy as np


def _build_tube_surface(
    p0: np.ndarray,
    p1: np.ndarray,
    r0: float,
    r1: float,
    n_theta: int = 18,
    n_len: int = 16,
) -> Dict[str, List[List[float]]]:
    """Build a smooth 3D tubular surface between points p0 and p1."""
    axis = p1 - p0
    length = float(np.linalg.norm(axis)) or 1.0
    tangent = axis / length

    ref = np.array([0.0, 1.0, 0.0]) if abs(tangent[1]) < 0.9 else np.array([1.0, 0.0, 0.0])
    n1 = np.cross(tangent, ref)
    n1 /= float(np.linalg.norm(n1)) or 1.0
    n2 = np.cross(tangent, n1)

    t = np.linspace(0.0, 1.0, n_len)
    theta = np.linspace(0.0, 2.0 * np.pi, n_theta)
    tt, th = np.meshgrid(t, theta)

    radii = r0 + (r1 - r0) * tt
    center = p0[:, None, None] + axis[:, None, None] * tt[None, :, :]
    offset = radii[None, :, :] * (
        n1[:, None, None] * np.cos(th)[None, :, :]
        + n2[:, None, None] * np.sin(th)[None, :, :]
    )
    pts = center + offset
    return {
        "x": np.round(pts[0], 4).tolist(),
        "y": np.round(pts[1], 4).tolist(),
        "z": np.round(pts[2], 4).tolist(),
    }


def _build_lobe_surface(
    side: str,
    cam_2d: np.ndarray,
    n_u: int = 44,
    n_v: int = 52,
) -> Dict[str, Any]:
    """
    Generate high-resolution anatomical 3D surface coordinates (x, y, z) and mapped
    Grad-CAM intensity (`intensity`) for either 'right' or 'left' lung.
    """
    u = np.linspace(0.0, 2.0 * np.pi, n_u)
    v = np.linspace(-0.5 * np.pi, 0.5 * np.pi, n_v)
    uu, vv = np.meshgrid(u, v)

    # Anatomical vertical tapering: narrow apex, wider mid/lower lung, costophrenic flare
    taper = 0.68 + 0.34 * np.cos(vv - 0.28)
    rx = 1.08 * taper
    ry = 0.88 * taper
    rz = 2.15

    x_local = rx * np.cos(vv) * np.cos(uu)
    y_local = ry * np.cos(vv) * np.sin(uu)
    z_local = rz * np.sin(vv)

    # Oblique fissure subtle anatomical groove across lateral/anterior surface
    fissure_plane = z_local - 0.45 * y_local + 0.10
    oblique_groove = 0.045 * np.exp(-(fissure_plane ** 2) / 0.018)

    if side == "right":
        # Patient's right lung (viewer's left): 3-lobe silhouette + horizontal fissure
        medial_flatten = np.where(x_local > 0.32, 0.32 + (x_local - 0.32) * 0.42, x_local)
        horiz_groove = 0.035 * np.exp(-((z_local - 0.25) ** 2) / 0.015) * (y_local < 0.2)
        x = medial_flatten - 1.34
        y = y_local * (1.0 - oblique_groove - horiz_groove)
        z = z_local
    else:
        # Patient's left lung (viewer's right): cardiac notch indentation on lower-medial aspect
        medial_flatten = np.where(x_local < -0.32, -0.32 + (x_local + 0.32) * 0.42, x_local)
        notch = np.exp(-((z_local + 0.72) ** 2) / 0.42) * np.exp(-((medial_flatten + 0.32) ** 2) / 0.32)
        x = medial_flatten + 1.34 + 0.38 * notch
        y = y_local * (1.0 - 0.16 * notch - oblique_groove)
        z = z_local

    # Concave diaphragmatic dome at the base with sharper costophrenic angles
    base_mask = z < -1.15
    dome = 0.24 * np.cos(np.clip(x_local, -1.0, 1.0) * 1.15)
    z = np.where(base_mask, z + dome, z)

    # Map 3D (x, z) coordinates onto 2D Grad-CAM image space
    cam_small = cv2.resize(cam_2d.astype(np.float32), (80, 80), interpolation=cv2.INTER_CUBIC)
    cam_small = np.clip(cam_small, 0.0, 1.0)
    h, w = cam_small.shape

    col_idx = np.clip(((x + 2.65) / 5.3) * (w - 1), 0, w - 1).astype(int)
    row_idx = np.clip(((2.2 - z) / 4.4) * (h - 1), 0, h - 1).astype(int)

    intensity = cam_small[row_idx, col_idx]
    anterior_factor = 0.86 + 0.14 * np.clip((y + 1.0) / 2.0, 0.0, 1.0)
    intensity = np.clip(intensity * anterior_factor, 0.0, 1.0)

    # Subtle 3D relief on high-impact focal regions
    nx = np.cos(vv) * np.cos(uu)
    ny = np.cos(vv) * np.sin(uu)
    relief = 0.06 * (intensity ** 1.5)
    x = x + relief * nx
    y = y + relief * ny

    return {
        "x": np.round(x, 4).tolist(),
        "y": np.round(y, 4).tolist(),
        "z": np.round(z, 4).tolist(),
        "intensity": np.round(intensity, 4).tolist(),
    }


def _extract_hotspots(
    right_lung: Dict[str, Any], left_lung: Dict[str, Any], threshold: float = 0.62
) -> Dict[str, List[float]]:
    """Extract top focal Grad-CAM hotspot coordinates for 3D scatter markers."""
    hx: List[float] = []
    hy: List[float] = []
    hz: List[float] = []
    hval: List[float] = []

    for lobe in (right_lung, left_lung):
        x_arr = np.asarray(lobe["x"])
        y_arr = np.asarray(lobe["y"])
        z_arr = np.asarray(lobe["z"])
        i_arr = np.asarray(lobe["intensity"])

        # Focus on anterior/lateral surface peaks
        mask = (i_arr >= threshold) & (y_arr >= -0.25)
        if not np.any(mask):
            continue
        idxs = np.argwhere(mask)
        # Subsample to at most 18 clean markers per lung
        step = max(1, len(idxs) // 18)
        for r, c in idxs[::step]:
            hx.append(float(x_arr[r, c]))
            hy.append(float(y_arr[r, c]))
            hz.append(float(z_arr[r, c]))
            hval.append(float(i_arr[r, c]))

    return {"x": hx, "y": hy, "z": hz, "intensity": hval}


def generate_lung_3d_payload(cam_2d: np.ndarray) -> Dict[str, Any]:
    """Return 3D surface arrays for both lungs, bronchial tree, and focal hotspots."""
    right_lung = _build_lobe_surface("right", cam_2d)
    left_lung = _build_lobe_surface("left", cam_2d)

    trachea = _build_tube_surface(
        np.array([0.0, 0.0, 2.75]), np.array([0.0, 0.0, 1.05]), r0=0.17, r1=0.16
    )
    bronchus_right = _build_tube_surface(
        np.array([0.0, 0.0, 1.10]), np.array([-0.85, 0.0, 0.45]), r0=0.13, r1=0.09
    )
    bronchus_left = _build_tube_surface(
        np.array([0.0, 0.0, 1.10]), np.array([0.85, 0.0, 0.42]), r0=0.13, r1=0.09
    )
    hotspots = _extract_hotspots(right_lung, left_lung)

    return {
        "right_lung": right_lung,
        "left_lung": left_lung,
        "airways": {
            "trachea": trachea,
            "bronchus_right": bronchus_right,
            "bronchus_left": bronchus_left,
        },
        "hotspots": hotspots,
    }

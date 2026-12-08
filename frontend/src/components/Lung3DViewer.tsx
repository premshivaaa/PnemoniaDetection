"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Box, Eye } from "lucide-react";
import type { Lung3DPayload } from "@/types/analysis";

const Plotly3DCanvas = dynamic(
  async () => {
    const plotlyMod = await import("plotly.js-dist-min");
    const Plotly =
      (plotlyMod as unknown as { default?: unknown }).default ?? plotlyMod;
    const createPlotlyComponent = (await import("react-plotly.js/factory"))
      .default;
    return createPlotlyComponent(Plotly);
  },
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[520px] items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60 text-xs text-slate-400">
        Loading interactive 3D lung reconstruction...
      </div>
    ),
  }
);

type CameraPreset = "anterior" | "posterior" | "right" | "left" | "superior";

const CAMERA_EYES: Record<CameraPreset, { x: number; y: number; z: number }> = {
  anterior: { x: 0.0, y: -2.45, z: 0.35 },
  posterior: { x: 0.0, y: 2.45, z: 0.35 },
  right: { x: -2.5, y: -0.2, z: 0.3 },
  left: { x: 2.5, y: -0.2, z: 0.3 },
  superior: { x: 0.0, y: -0.35, z: 2.7 },
};

interface Lung3DViewerProps {
  lung3d: Lung3DPayload;
}

export function Lung3DViewer({ lung3d }: Lung3DViewerProps) {
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("anterior");
  const [showAirways, setShowAirways] = useState(true);

  // Clinical dark-to-gold-to-red lung damage colorscale
  const colorscale: [number, string][] = [
    [0.0, "#111827"],
    [0.25, "#1e293b"],
    [0.48, "#eab308"],
    [0.72, "#f97316"],
    [1.0, "#ef4444"],
  ];

  const surfaceLighting = {
    ambient: 0.55,
    diffuse: 0.88,
    specular: 0.38,
    roughness: 0.42,
    fresnel: 0.25,
  };

  const data: Plotly.Data[] = [
    {
      type: "surface",
      name: "Right Lung",
      x: lung3d.right_lung.x,
      y: lung3d.right_lung.y,
      z: lung3d.right_lung.z,
      surfacecolor: lung3d.right_lung.intensity,
      colorscale,
      cmin: 0,
      cmax: 1,
      showscale: false,
      opacity: 0.88,
      lighting: surfaceLighting,
      lightposition: { x: 100, y: -220, z: 160 },
      hovertemplate:
        "<b>Right Lung</b><br>Damage Intensity: %{surfacecolor:.2f}<extra></extra>",
    } as Plotly.Data,
    {
      type: "surface",
      name: "Left Lung",
      x: lung3d.left_lung.x,
      y: lung3d.left_lung.y,
      z: lung3d.left_lung.z,
      surfacecolor: lung3d.left_lung.intensity,
      colorscale,
      cmin: 0,
      cmax: 1,
      colorbar: {
        title: { text: "Intensity", font: { color: "#cbd5e1", size: 11 } },
        tickfont: { color: "#94a3b8", size: 10 },
        thickness: 14,
        len: 0.78,
      },
      opacity: 0.88,
      lighting: surfaceLighting,
      lightposition: { x: 100, y: -220, z: 160 },
      hovertemplate:
        "<b>Left Lung</b><br>Damage Intensity: %{surfacecolor:.2f}<extra></extra>",
    } as Plotly.Data,
  ];

  if (showAirways && lung3d.airways) {
    const airwayParts = [
      { name: "Trachea", surf: lung3d.airways.trachea },
      { name: "Right Main Bronchus", surf: lung3d.airways.bronchus_right },
      { name: "Left Main Bronchus", surf: lung3d.airways.bronchus_left },
    ];
    for (const part of airwayParts) {
      data.push({
        type: "surface",
        name: part.name,
        x: part.surf.x,
        y: part.surf.y,
        z: part.surf.z,
        colorscale: [
          [0, "#94a3b8"],
          [1, "#475569"],
        ],
        showscale: false,
        opacity: 0.65,
        lighting: surfaceLighting,
        hoverinfo: "name",
      } as Plotly.Data);
    }
  }

  if (lung3d.hotspots && lung3d.hotspots.x.length > 0) {
    data.push({
      type: "scatter3d",
      mode: "markers",
      name: "Focal Opacity Peaks",
      x: lung3d.hotspots.x,
      y: lung3d.hotspots.y,
      z: lung3d.hotspots.z,
      marker: {
        size: 4.5,
        color: lung3d.hotspots.intensity,
        colorscale: [
          [0, "#f97316"],
          [1, "#ef4444"],
        ],
        opacity: 0.92,
        line: { color: "#fef2f2", width: 0.8 },
      },
      hovertemplate:
        "<b>Focal Peak</b><br>Intensity: %{marker.color:.2f}<extra></extra>",
    } as Plotly.Data);
  }

  const layout: Partial<Plotly.Layout> = {
    autosize: true,
    height: 520,
    margin: { l: 0, r: 0, t: 8, b: 0 },
    paper_bgcolor: "rgba(11, 17, 32, 0)",
    plot_bgcolor: "rgba(11, 17, 32, 0)",
    showlegend: false,
    scene: {
      bgcolor: "rgba(5, 8, 18, 0.96)",
      aspectmode: "data",
      camera: {
        eye: CAMERA_EYES[cameraPreset],
      },
      xaxis: { visible: false, showgrid: false },
      yaxis: { visible: false, showgrid: false },
      zaxis: { visible: false, showgrid: false },
    },
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5 shadow-lg">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Box className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-slate-100">
            3D Lung Visualization &amp; Damage Mapping
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-800 bg-slate-900/80 p-0.5 text-[11px]">
            {(
              [
                ["anterior", "Front"],
                ["posterior", "Back"],
                ["right", "Right"],
                ["left", "Left"],
                ["superior", "Top"],
              ] as [CameraPreset, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCameraPreset(key)}
                className={`rounded-md px-2 py-1 font-medium transition ${
                  cameraPreset === key
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAirways((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              showAirways
                ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                : "border-slate-700 bg-slate-800 text-slate-400"
            }`}
          >
            <Eye className="h-3 w-3" />
            Airways
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#050812]">
        <Plotly3DCanvas
          data={data}
          layout={layout}
          useResizeHandler
          style={{ width: "100%", height: "520px" }}
          config={{
            responsive: true,
            displaylogo: false,
            modeBarButtonsToRemove: ["toImage"],
          }}
        />

        {/* Floating Lung Damage Map Legend (bottom-left) */}
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-2.5 text-[11px] shadow-lg backdrop-blur">
          <p className="mb-1.5 font-semibold text-slate-200">Lung Damage Map</p>
          <div className="space-y-1 text-slate-300">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
              <span>Severe damage</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
              <span>Moderate damage</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
              <span>Mild damage</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-600" />
              <span>Healthy / Low impact</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

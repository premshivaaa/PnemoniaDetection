"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Box, Eye } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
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
      <div className="flex h-[500px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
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
  const { theme } = useTheme();
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("anterior");
  const [showAirways, setShowAirways] = useState(true);
  const isDark = theme === "dark";

  const colorscale: [number, string][] = isDark
    ? [
        [0.0, "#111827"],
        [0.25, "#1e293b"],
        [0.48, "#eab308"],
        [0.72, "#f97316"],
        [1.0, "#ef4444"],
      ]
    : [
        [0.0, "#cbd5e1"],
        [0.25, "#94a3b8"],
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
        title: {
          text: "Intensity",
          font: { color: isDark ? "#cbd5e1" : "#334155", size: 11 },
        },
        tickfont: { color: isDark ? "#94a3b8" : "#64748b", size: 10 },
        thickness: 12,
        len: 0.75,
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
    height: 500,
    margin: { l: 0, r: 0, t: 8, b: 0 },
    paper_bgcolor: "rgba(0, 0, 0, 0)",
    plot_bgcolor: "rgba(0, 0, 0, 0)",
    showlegend: false,
    scene: {
      bgcolor: isDark ? "rgba(5, 8, 18, 0.96)" : "rgba(241, 245, 249, 0.95)",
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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Box className="h-4 w-4 text-emerald-500" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            3D Lung Reconstruction
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] dark:border-slate-800 dark:bg-slate-900/80">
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
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  cameraPreset === key
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-emerald-300"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAirways((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-medium transition ${
              showAirways
                ? "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300"
                : "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
            }`}
          >
            <Eye className="h-3 w-3" />
            Airways
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-[#050812]">
        <Plotly3DCanvas
          data={data}
          layout={layout}
          useResizeHandler
          style={{ width: "100%", height: "500px" }}
          config={{
            responsive: true,
            displaylogo: false,
            modeBarButtonsToRemove: ["toImage"],
          }}
        />

        {/* Minimal Floating Lung Damage Map Legend */}
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-[11px] shadow-sm backdrop-blur dark:border-slate-700/80 dark:bg-slate-950/85">
          <p className="mb-1 font-semibold text-slate-700 dark:text-slate-200">
            Lung Damage Map
          </p>
          <div className="space-y-1 text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              <span>Severe</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-orange-500" />
              <span>Moderate</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-yellow-400" />
              <span>Mild</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-600" />
              <span>Healthy</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

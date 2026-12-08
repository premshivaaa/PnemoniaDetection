"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Eye, FileText } from "lucide-react";
import type { AnalysisResponse } from "@/types/analysis";

interface GradCamViewerProps {
  analysis: AnalysisResponse;
  opacity: number;
}

export function GradCamViewer({ analysis, opacity }: GradCamViewerProps) {
  const [showDicomDrawer, setShowDicomDrawer] = useState(false);

  const originalSrc = `data:image/png;base64,${analysis.images.original_base64}`;
  const heatmapSrc = `data:image/png;base64,${analysis.images.heatmap_base64}`;

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5 shadow-lg">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-slate-100">
            2D Explainability — Original X-Ray &amp; Grad-CAM Overlay
          </h3>
        </div>

        <div className="flex items-center gap-3">
          {/* Green -> Red Impact Legend */}
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1 text-[11px] text-slate-300">
            <span>Low Impact</span>
            <div className="h-2.5 w-24 rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-500" />
            <span>High Impact</span>
          </div>

          {analysis.dicom_metadata && (
            <button
              type="button"
              onClick={() => setShowDicomDrawer((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300 transition hover:bg-sky-500/20"
            >
              <FileText className="h-3.5 w-3.5" />
              DICOM Info
              {showDicomDrawer ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {showDicomDrawer && analysis.dicom_metadata && (
        <div className="mb-4 rounded-xl border border-sky-500/25 bg-slate-900/70 p-3 text-xs">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Object.entries(analysis.dicom_metadata).map(([k, v]) => (
              <div key={k}>
                <span className="text-slate-400">{k}: </span>
                <span className="font-mono text-slate-200">
                  {v !== null && v !== "" ? String(v) : "—"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Original X-Ray */}
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-black">
          <div className="border-b border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-300">
            Original Radiograph
          </div>
          <div className="flex aspect-square items-center justify-center p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={originalSrc}
              alt="Original Chest X-Ray"
              className="max-h-full max-w-full rounded object-contain"
            />
          </div>
        </div>

        {/* Interactive Live Blended Grad-CAM Overlay */}
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-black">
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-300">
            <span>Heatmap Overlay</span>
            <span className="font-mono text-[11px] text-emerald-300">
              {Math.round(opacity * 100)}%
            </span>
          </div>
          <div className="relative flex aspect-square items-center justify-center p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={originalSrc}
              alt="Base Chest X-Ray"
              className="max-h-full max-w-full rounded object-contain"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={heatmapSrc}
              alt="Grad-CAM Heatmap"
              style={{ opacity }}
              className="pointer-events-none absolute inset-2 m-auto max-h-[calc(100%-1rem)] max-w-[calc(100%-1rem)] rounded object-contain transition-opacity duration-75"
            />
          </div>
        </div>

        {/* Pure Grad-CAM Activation Intensity Map */}
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-black">
          <div className="border-b border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-300">
            Grad-CAM Activation Map
          </div>
          <div className="flex aspect-square items-center justify-center p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={heatmapSrc}
              alt="Grad-CAM Activation Intensity Map"
              className="max-h-full max-w-full rounded object-contain"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

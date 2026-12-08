"use client";

import React from "react";
import {
  Activity,
  Clock,
  Gauge,
  HeartPulse,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { AnalysisResponse } from "@/types/analysis";

interface DiagnosticCardsProps {
  analysis: AnalysisResponse;
}

export function DiagnosticCards({ analysis }: DiagnosticCardsProps) {
  const isPneumonia = analysis.prediction === "PNEUMONIA";
  const affectedTissue = Math.max(
    0,
    100 - analysis.damage_breakdown.healthy_tissue
  );

  const severityStyles: Record<string, string> = {
    Normal: "text-emerald-300 border-emerald-500/40 bg-emerald-500/15",
    Mild: "text-amber-300 border-amber-500/40 bg-amber-500/15",
    Moderate: "text-orange-300 border-orange-500/40 bg-orange-500/15",
    Severe: "text-rose-300 border-rose-500/40 bg-rose-500/15",
  };

  const sevClass =
    severityStyles[analysis.severity] ||
    "text-slate-200 border-slate-700 bg-slate-800/50";

  return (
    <div
      className={`rounded-2xl border p-6 shadow-xl transition-all ${
        isPneumonia
          ? "border-rose-500/40 bg-gradient-to-br from-rose-950/40 via-[#111827] to-[#111827]"
          : "border-emerald-500/40 bg-gradient-to-br from-emerald-950/35 via-[#111827] to-[#111827]"
      }`}
    >
      {/* Primary Hero Prediction Banner */}
      <div className="flex flex-col gap-5 border-b border-slate-800/80 pb-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <div
            className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border ${
              isPneumonia
                ? "border-rose-500/40 bg-rose-500/15 text-rose-400"
                : "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
            }`}
          >
            {isPneumonia ? (
              <ShieldAlert className="h-8 w-8" />
            ) : (
              <ShieldCheck className="h-8 w-8" />
            )}
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              Primary AI Diagnostic Prediction
            </p>
            <h2
              className={`mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl ${
                isPneumonia ? "text-rose-300" : "text-emerald-300"
              }`}
            >
              {isPneumonia ? "PNEUMONIA DETECTED" : "NORMAL — CLEAR LUNGS"}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Case ID:{" "}
              <span className="font-mono text-slate-300">
                {analysis.analysis_id.slice(0, 8)}
              </span>{" "}
              · DenseNet-121 + Grad-CAM Screening
            </p>
          </div>
        </div>

        {/* Prominent Confidence Readout */}
        <div className="min-w-[220px] rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5 font-medium">
              <Gauge className="h-3.5 w-3.5 text-sky-400" />
              Model Confidence
            </span>
            <span className="font-mono text-lg font-bold text-slate-100">
              {analysis.confidence.toFixed(1)}%
            </span>
          </div>
          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isPneumonia ? "bg-rose-500" : "bg-emerald-500"
              }`}
              style={{ width: `${Math.min(100, Math.max(0, analysis.confidence))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Secondary Clinical KPI Strip inside Prediction Box */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-xl border border-slate-800/90 bg-slate-900/65 px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Activity className="h-4 w-4 text-amber-400" />
            <span>Severity Level</span>
          </div>
          <span
            className={`rounded-lg border px-2.5 py-0.5 text-xs font-bold ${sevClass}`}
          >
            {analysis.severity}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-800/90 bg-slate-900/65 px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <HeartPulse className="h-4 w-4 text-emerald-400" />
            <span>Affected Lung ROI</span>
          </div>
          <span className="font-mono text-sm font-bold text-slate-100">
            {affectedTissue.toFixed(1)}%
          </span>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-800/90 bg-slate-900/65 px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Clock className="h-4 w-4 text-sky-400" />
            <span>CPU Inference</span>
          </div>
          <span className="font-mono text-sm font-bold text-slate-100">
            {analysis.inference_time_sec.toFixed(2)}s
          </span>
        </div>
      </div>
    </div>
  );
}

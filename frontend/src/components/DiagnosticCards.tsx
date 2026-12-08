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
    Normal:
      "text-emerald-700 border-emerald-200 bg-emerald-50 dark:text-emerald-300 dark:border-emerald-500/30 dark:bg-emerald-500/10",
    Mild: "text-amber-700 border-amber-200 bg-amber-50 dark:text-amber-300 dark:border-amber-500/30 dark:bg-amber-500/10",
    Moderate:
      "text-orange-700 border-orange-200 bg-orange-50 dark:text-orange-300 dark:border-orange-500/30 dark:bg-orange-500/10",
    Severe:
      "text-rose-700 border-rose-200 bg-rose-50 dark:text-rose-300 dark:border-rose-500/30 dark:bg-rose-500/10",
  };

  const sevClass =
    severityStyles[analysis.severity] ||
    "text-slate-700 border-slate-200 bg-slate-50 dark:text-slate-200 dark:border-slate-700 dark:bg-slate-800/50";

  return (
    <div
      className={`rounded-2xl border bg-white p-6 shadow-sm transition-colors dark:bg-[#111827] ${
        isPneumonia
          ? "border-rose-200 dark:border-rose-500/35"
          : "border-emerald-200 dark:border-emerald-500/35"
      }`}
    >
      {/* Primary Hero Prediction Banner */}
      <div className="flex flex-col gap-5 border-b border-slate-100 pb-5 dark:border-slate-800/80 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <div
            className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border ${
              isPneumonia
                ? "border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400"
                : "border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400"
            }`}
          >
            {isPneumonia ? (
              <ShieldAlert className="h-7 w-7" />
            ) : (
              <ShieldCheck className="h-7 w-7" />
            )}
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              Diagnostic Prediction
            </p>
            <h2
              className={`mt-1 text-2xl font-bold tracking-tight sm:text-3xl ${
                isPneumonia
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {isPneumonia ? "PNEUMONIA DETECTED" : "NORMAL — CLEAR LUNGS"}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Case{" "}
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {analysis.analysis_id.slice(0, 8)}
              </span>{" "}
              · DenseNet-121
            </p>
          </div>
        </div>

        {/* Confidence Readout */}
        <div className="min-w-[220px] rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5 font-medium">
              <Gauge className="h-3.5 w-3.5 text-sky-500" />
              Confidence
            </span>
            <span className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
              {analysis.confidence.toFixed(1)}%
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isPneumonia ? "bg-rose-500" : "bg-emerald-500"
              }`}
              style={{
                width: `${Math.min(100, Math.max(0, analysis.confidence))}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Minimal Secondary KPI Strip */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800/80 dark:bg-slate-900/50">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Activity className="h-4 w-4 text-amber-500" />
            <span>Severity</span>
          </div>
          <span
            className={`rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${sevClass}`}
          >
            {analysis.severity}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800/80 dark:bg-slate-900/50">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <HeartPulse className="h-4 w-4 text-emerald-500" />
            <span>Affected ROI</span>
          </div>
          <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
            {affectedTissue.toFixed(1)}%
          </span>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800/80 dark:bg-slate-900/50">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="h-4 w-4 text-sky-500" />
            <span>Inference</span>
          </div>
          <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
            {analysis.inference_time_sec.toFixed(2)}s
          </span>
        </div>
      </div>
    </div>
  );
}

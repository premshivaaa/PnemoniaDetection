"use client";

import React, { useState } from "react";
import { ClipboardList, Download, Loader2 } from "lucide-react";
import { downloadPdfReport } from "@/lib/api";
import type { AnalysisResponse } from "@/types/analysis";

interface RecommendationsCardProps {
  analysis: AnalysisResponse;
}

export function RecommendationsCard({ analysis }: RecommendationsCardProps) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownload = async () => {
    setDownloading(true);
    setError(null);
    try {
      const blob = await downloadPdfReport(analysis);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pulmovision_report_${analysis.analysis_id.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to download PDF");
    } finally {
      setDownloading(false);
    }
  };

  const badgeColors: Record<string, string> = {
    Urgent: "border-rose-500/40 bg-rose-500/15 text-rose-300",
    High: "border-orange-500/40 bg-orange-500/15 text-orange-300",
    Moderate: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    Advisory: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    Clinical: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    Routine: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    "Follow-up": "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    Disclaimer: "border-slate-700 bg-slate-800 text-slate-300",
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5 shadow-lg">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-slate-100">
            Automated Screening Recommendations &amp; Report Export
          </h3>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-md transition hover:bg-emerald-400 disabled:opacity-60"
        >
          {downloading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          Download Medical Report (PDF)
        </button>
      </div>

      {error && (
        <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {analysis.recommendations.map((rec, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5"
          >
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  badgeColors[rec.priority] ||
                  "border-slate-700 bg-slate-800 text-slate-300"
                }`}
              >
                {rec.priority}
              </span>
              <h4 className="text-xs font-semibold text-slate-100">
                {rec.title}
              </h4>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">{rec.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

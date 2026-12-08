"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, Info, Maximize2, Microscope, Minimize2 } from "lucide-react";
import { analyzeXray } from "@/lib/api";
import type { AnalysisResponse } from "@/types/analysis";
import { UploadPanel } from "@/components/UploadPanel";
import { DiagnosticCards } from "@/components/DiagnosticCards";
import { GradCamViewer } from "@/components/GradCamViewer";
import { SeverityBreakdown } from "@/components/SeverityBreakdown";
import { Lung3DViewer } from "@/components/Lung3DViewer";
import { RecommendationsCard } from "@/components/RecommendationsCard";

export default function DiagnosticWorkspacePage() {
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [opacity, setOpacity] = useState<number>(0.45);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [selectedFilename, setSelectedFilename] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedView, setExpandedView] = useState<boolean>(false);

  const handleAnalyzeFile = async (file: File) => {
    setIsLoading(true);
    setError(null);
    setSelectedFilename(file.name);

    try {
      const result = await analyzeXray(file, opacity);
      setAnalysis(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to analyze radiograph. Ensure the FastAPI backend is running."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSample = async (sampleType: "normal" | "pneumonia") => {
    const filename =
      sampleType === "normal" ? "normal_sample.png" : "pneumonia_sample.png";
    setIsLoading(true);
    setError(null);
    setSelectedFilename(filename);

    try {
      const response = await fetch(`/samples/${filename}`);
      if (!response.ok) {
        throw new Error(`Sample radiograph not found (${filename})`);
      }
      const blob = await response.blob();
      const file = new File([blob], filename, { type: "image/png" });
      const result = await analyzeXray(file, opacity);
      setAnalysis(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load sample radiograph."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {analysis?.demo_mode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-amber-500" />
            <span>
              <strong>Demo Mode:</strong> Trained checkpoint is not loaded; running
              with ImageNet-initialized weights.
            </span>
          </div>
          <Link
            href="/metrics"
            className="font-semibold underline underline-offset-2"
          >
            Model &amp; Metrics →
          </Link>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {(!analysis || !expandedView) && (
          <aside className={analysis ? "lg:col-span-3" : "lg:col-span-4"}>
            <UploadPanel
              onAnalyzeFile={handleAnalyzeFile}
              onLoadSample={handleLoadSample}
              opacity={opacity}
              onOpacityChange={setOpacity}
              isLoading={isLoading}
              selectedFilename={selectedFilename}
              dicomMetadata={analysis?.dicom_metadata ?? null}
            />
          </aside>
        )}

        <section
          className={`space-y-5 ${
            !analysis
              ? "lg:col-span-8"
              : expandedView
              ? "lg:col-span-12"
              : "lg:col-span-9"
          }`}
        >
          {analysis && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setExpandedView((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:border-emerald-500/40 hover:text-emerald-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-emerald-400"
              >
                {expandedView ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    Show Controls
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    Expand Workspace
                  </>
                )}
              </button>
            </div>
          )}

          {!analysis ? (
            <div className="flex min-h-[440px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 p-8 text-center dark:border-slate-800 dark:bg-[#111827]/60">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Microscope className="h-6 w-6" />
              </div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Ready for Chest X-Ray Analysis
              </h2>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Upload a Chest X-Ray (<code>.png</code>, <code>.jpg</code>,{" "}
                <code>.jpeg</code>, or DICOM <code>.dcm</code>) or select a sample
                radiograph to run DenseNet-121 screening, Grad-CAM explainability, and
                3D lung reconstruction.
              </p>
            </div>
          ) : (
            <>
              <DiagnosticCards analysis={analysis} />
              <GradCamViewer analysis={analysis} opacity={opacity} />
              <SeverityBreakdown breakdown={analysis.damage_breakdown} />
              <Lung3DViewer lung3d={analysis.lung_3d} />
              <RecommendationsCard analysis={analysis} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}

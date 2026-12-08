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
    <div className="space-y-5">
      {/* Demo Mode Banner */}
      {analysis?.demo_mode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>Demo Mode Active:</strong> Trained checkpoint (
              <code className="rounded bg-amber-950/60 px-1 py-0.5 font-mono">
                densenet121_pneumonia.pth
              </code>
              ) is not yet loaded; running with ImageNet-initialized weights.
            </span>
          </div>
          <Link
            href="/metrics"
            className="font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-100"
          >
            View Training Instructions →
          </Link>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Control Panel (slims down after prediction, or hides in expanded view) */}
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

        {/* Right Results Dashboard (takes majority of UI after prediction) */}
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
              >
                {expandedView ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    Show Controls Sidebar
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    Expand Prediction Workspace
                  </>
                )}
              </button>
            </div>
          )}
          {!analysis ? (
            <div className="flex min-h-[460px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#111827]/70 p-8 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <Microscope className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-semibold text-slate-100">
                Ready for Chest X-Ray Analysis
              </h2>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-400">
                Upload a Chest X-Ray (<code className="text-slate-300">.png</code>,{" "}
                <code className="text-slate-300">.jpg</code>,{" "}
                <code className="text-slate-300">.jpeg</code>, or native DICOM{" "}
                <code className="text-slate-300">.dcm</code>) or select one of the
                quick-test sample radiographs on the left to generate DenseNet-121
                predictions, Grad-CAM explainability, 3D lung surface mapping, and a
                downloadable PDF report.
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

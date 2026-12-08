"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Layers,
  Loader2,
  Rocket,
} from "lucide-react";
import { fetchMetrics } from "@/lib/api";
import type { MetricsResponse } from "@/types/analysis";

export default function ModelMetricsPage() {
  const [data, setData] = useState<MetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchMetrics()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active)
          setError(err instanceof Error ? err.message : "Failed to load metrics");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[360px] items-center justify-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
        Loading model metrics &amp; architecture...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-200">
        {error || "Unable to reach /api/metrics on the backend."}
      </div>
    );
  }

  const m = data.metrics;
  const targets = m.target_benchmarks;
  const formatPct = (val: number | null | undefined, fallback?: number) => {
    if (typeof val === "number") return `${(val * 100).toFixed(1)}%`;
    if (typeof fallback === "number") return `~${(fallback * 100).toFixed(0)}% (Target)`;
    return "—";
  };

  const kpiCards = [
    {
      label: "Test Accuracy",
      value: formatPct(m.accuracy, targets?.accuracy),
    },
    {
      label: "Precision",
      value: formatPct(m.precision, targets?.precision),
    },
    {
      label: "Recall (Sensitivity)",
      value: formatPct(m.recall, targets?.recall),
    },
    {
      label: "F1-Score",
      value: formatPct(m.f1_score, targets?.f1_score),
    },
  ];

  return (
    <div className="space-y-6">
      {!data.metrics_available && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          Trained evaluation artifacts (<code>backend/models/metrics.json</code> and{" "}
          <code>training_history.png</code>) are not yet present. Displaying target
          benchmarks and training instructions below.
        </div>
      )}

      {/* Test Evaluation KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-800 bg-[#111827] p-5 shadow-lg"
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{card.label}</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-100">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Architecture & Roadmap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5 shadow-lg">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Model Architecture &amp; Training Hyperparameters
            </h2>
          </div>
          <dl className="space-y-3 text-xs">
            {Object.entries(data.architecture).map(([key, val]) => (
              <div
                key={key}
                className="flex flex-col justify-between gap-1 rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-2.5 sm:flex-row sm:items-center"
              >
                <dt className="font-medium capitalize text-slate-400">{key}</dt>
                <dd className="font-mono text-slate-200">{val}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5 shadow-lg">
          <div className="mb-4 flex items-center gap-2">
            <Rocket className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Clinical &amp; Engineering Roadmap
            </h2>
          </div>
          <ul className="space-y-3 text-xs text-slate-300">
            <li className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <Layers className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="font-semibold text-slate-100">
                  Multi-Disease Thoracic Classification
                </p>
                <p className="mt-0.5 text-slate-400">
                  Expand beyond binary Normal/Pneumonia to detect pleural effusion,
                  cardiomegaly, pneumothorax, and pulmonary nodules.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <Layers className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
              <div>
                <p className="font-semibold text-slate-100">
                  Model Ensembling &amp; Uncertainty Calibration
                </p>
                <p className="mt-0.5 text-slate-400">
                  Combine DenseNet-121 with ConvNeXt / Swin-T backbones and temperature
                  scaling for calibrated clinical confidence intervals.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
              <Layers className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <p className="font-semibold text-slate-100">
                  PACS / DICOMweb &amp; EHR Integration
                </p>
                <p className="mt-0.5 text-slate-400">
                  Integrate HL7 FHIR / DICOMweb QIDO-RS and STOW-RS connectors for
                  seamless hospital radiology workflow interoperability.
                </p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

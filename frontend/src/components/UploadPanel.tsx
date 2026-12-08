"use client";

import React, { useRef, useState } from "react";
import {
  FileImage,
  FileText,
  Loader2,
  Sliders,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import type { DicomMetadata } from "@/types/analysis";

interface UploadPanelProps {
  onAnalyzeFile: (file: File) => void;
  onLoadSample: (sampleType: "normal" | "pneumonia") => void;
  opacity: number;
  onOpacityChange: (value: number) => void;
  isLoading: boolean;
  selectedFilename: string | null;
  dicomMetadata: DicomMetadata | null;
}

export function UploadPanel({
  onAnalyzeFile,
  onLoadSample,
  opacity,
  onOpacityChange,
  isLoading,
  selectedFilename,
  dicomMetadata,
}: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onAnalyzeFile(files[0]);
  };

  return (
    <div className="space-y-4">
      {/* Upload Card */}
      <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5 shadow-lg">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
            Radiograph Input
          </h2>
          <span className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[11px] font-medium text-slate-300">
            PNG · JPG · JPEG · DICOM (.dcm)
          </span>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
            isDragging
              ? "border-emerald-400 bg-emerald-500/10"
              : "border-slate-700 bg-slate-900/50 hover:border-emerald-500/60 hover:bg-slate-900"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.dcm,image/png,image/jpeg,application/dicom"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />

          {isLoading ? (
            <Loader2 className="mb-3 h-9 w-9 animate-spin text-emerald-400" />
          ) : (
            <UploadCloud className="mb-3 h-9 w-9 text-emerald-400 transition group-hover:scale-105" />
          )}

          <p className="text-sm font-medium text-slate-200">
            {isLoading
              ? "Running DenseNet-121 + Grad-CAM..."
              : "Drop Chest X-Ray here or click to browse"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Supports standard images (PNG, JPG, JPEG) and native DICOM (.dcm)
          </p>

          {selectedFilename && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-200">
              <FileImage className="h-3.5 w-3.5 text-emerald-400" />
              <span className="max-w-[200px] truncate">{selectedFilename}</span>
            </div>
          )}
        </div>

        {/* Quick-test Sample Buttons */}
        <div className="mt-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>Quick-Test Sample Radiographs</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => onLoadSample("normal")}
              className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
            >
              Load Normal Sample
            </button>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => onLoadSample("pneumonia")}
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
            >
              Load Pneumonia Sample
            </button>
          </div>
        </div>
      </div>

      {/* Grad-CAM Opacity Slider */}
      <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5 shadow-lg">
        <div className="mb-2 flex items-center justify-between">
          <label
            htmlFor="gradcam-opacity"
            className="flex items-center gap-2 text-sm font-semibold text-slate-200"
          >
            <Sliders className="h-4 w-4 text-emerald-400" />
            Grad-CAM Overlay Opacity
          </label>
          <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs text-emerald-300">
            {opacity.toFixed(2)}
          </span>
        </div>
        <input
          id="gradcam-opacity"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={opacity}
          onChange={(e) => onOpacityChange(parseFloat(e.target.value))}
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-emerald-400"
        />
        <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
          <span>0.0 (Original)</span>
          <span>0.45 (Default)</span>
          <span>1.0 (Heatmap)</span>
        </div>
      </div>

      {/* DICOM Metadata Card (auto-appears when .dcm is analyzed) */}
      {dicomMetadata && (
        <div className="rounded-2xl border border-sky-500/30 bg-[#111827] p-5 shadow-lg">
          <div className="mb-3 flex items-center gap-2">
            <FileText className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-sky-200">
              DICOM Technical Metadata
            </h3>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
            {Object.entries(dicomMetadata).map(([key, val]) => (
              <div
                key={key}
                className="rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1.5"
              >
                <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                  {key}
                </dt>
                <dd className="mt-0.5 font-mono text-slate-200">
                  {val !== null && val !== "" ? String(val) : "—"}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

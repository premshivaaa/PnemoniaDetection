"use client";

import React, { useRef, useState } from "react";
import {
  FileImage,
  FileText,
  Loader2,
  Sliders,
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
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Radiograph Input
          </h2>
          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
            PNG · JPG · DICOM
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
          className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center transition ${
            isDragging
              ? "border-emerald-500 bg-emerald-500/5"
              : "border-slate-300 bg-slate-50/70 hover:border-emerald-500/60 hover:bg-slate-100/70 dark:border-slate-700 dark:bg-slate-900/40 dark:hover:bg-slate-900/80"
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
            <Loader2 className="mb-3 h-7 w-7 animate-spin text-emerald-500" />
          ) : (
            <UploadCloud className="mb-3 h-7 w-7 text-slate-400 transition group-hover:text-emerald-500" />
          )}

          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {isLoading ? "Analyzing radiograph..." : "Drop Chest X-Ray or browse"}
          </p>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            Supports .png, .jpg, .jpeg, and .dcm
          </p>

          {selectedFilename && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              <FileImage className="h-3.5 w-3.5 text-emerald-500" />
              <span className="max-w-[180px] truncate">{selectedFilename}</span>
            </div>
          )}
        </div>

        {/* Quick-test Sample Buttons */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onLoadSample("normal")}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-emerald-500/40 hover:text-emerald-600 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:text-emerald-400"
          >
            Normal Sample
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onLoadSample("pneumonia")}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-rose-500/40 hover:text-rose-600 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:text-rose-400"
          >
            Pneumonia Sample
          </button>
        </div>
      </div>

      {/* Grad-CAM Opacity Slider */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
        <div className="mb-2.5 flex items-center justify-between">
          <label
            htmlFor="gradcam-opacity"
            className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            <Sliders className="h-3.5 w-3.5 text-emerald-500" />
            Overlay Opacity
          </label>
          <span className="font-mono text-xs font-medium text-slate-700 dark:text-slate-300">
            {Math.round(opacity * 100)}%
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
          className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-emerald-500 dark:bg-slate-800"
        />
      </div>

      {/* DICOM Metadata Card */}
      {dicomMetadata && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-3 flex items-center gap-2">
            <FileText className="h-4 w-4 text-sky-500" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              DICOM Metadata
            </h3>
          </div>
          <dl className="grid grid-cols-2 gap-2 text-xs">
            {Object.entries(dicomMetadata).map(([key, val]) => (
              <div
                key={key}
                className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-1.5 dark:border-slate-800/80 dark:bg-slate-900/50"
              >
                <dt className="text-[10px] uppercase tracking-wider text-slate-400">
                  {key}
                </dt>
                <dd className="mt-0.5 font-mono text-slate-700 dark:text-slate-200">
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

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Stethoscope,
  Wifi,
  WifiOff,
} from "lucide-react";
import { fetchHealth } from "@/lib/api";
import type { HealthResponse } from "@/types/analysis";

export function Navbar() {
  const pathname = usePathname();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const data = await fetchHealth();
        if (active) {
          setHealth(data);
          setOffline(false);
        }
      } catch {
        if (active) {
          setHealth(null);
          setOffline(true);
        }
      }
    };

    check();
    const timer = setInterval(check, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#0B1120]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-slate-100 sm:text-lg">
              PulmoVision AI — Pneumonia Detection &amp; 3D Grad-CAM
            </h1>
            <p className="text-xs text-slate-400">
              DenseNet-121 Explainable Radiology &amp; Native DICOM Workspace
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <nav className="flex items-center rounded-lg border border-slate-800 bg-[#111827] p-1">
            <Link
              href="/"
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                pathname === "/"
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Stethoscope className="h-3.5 w-3.5" />
              Diagnostic Workspace
            </Link>
            <Link
              href="/metrics"
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                pathname === "/metrics"
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Model &amp; Metrics
            </Link>
          </nav>

          {/* Backend Connection Status Pill */}
          <div
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
              offline
                ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                : health
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-slate-700 bg-slate-800/70 text-slate-300"
            }`}
          >
            {offline ? (
              <>
                <WifiOff className="h-3.5 w-3.5" />
                <span>Backend Offline</span>
              </>
            ) : health ? (
              <>
                <Wifi className="h-3.5 w-3.5" />
                <span>
                  API Connected ({health.device.toUpperCase()}
                  {health.demo_mode ? " · Demo" : " · Trained"})
                </span>
              </>
            ) : (
              <span>Connecting...</span>
            )}
          </div>
        </div>
      </div>

      {/* Medical Disclaimer Banner */}
      <div className="border-t border-amber-500/20 bg-amber-500/10 px-4 py-1.5 text-center text-xs text-amber-200">
        <span className="inline-flex items-center gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
          Decision-support &amp; screening tool only — not a replacement for licensed
          medical professionals.
        </span>
      </div>
    </header>
  );
}

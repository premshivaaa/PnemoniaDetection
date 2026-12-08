"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Moon,
  Stethoscope,
  Sun,
} from "lucide-react";
import { fetchHealth } from "@/lib/api";
import { useTheme } from "@/components/ThemeProvider";
import type { HealthResponse } from "@/types/analysis";

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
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
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1120]/85">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base">
              PulmoVision AI
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Pneumonia Detection &amp; 3D Grad-CAM
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <nav className="flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900/80">
            <Link
              href="/"
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                pathname === "/"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Stethoscope className="h-3.5 w-3.5" />
              Workspace
            </Link>
            <Link
              href="/metrics"
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                pathname === "/metrics"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Model &amp; Metrics
            </Link>
          </nav>

          {/* Minimal Backend Connection Pill */}
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
            <span
              className={`h-2 w-2 rounded-full ${
                offline
                  ? "bg-rose-500"
                  : health
                  ? "bg-emerald-500"
                  : "bg-slate-400"
              }`}
            />
            <span>
              {offline
                ? "API Offline"
                : health
                ? `Connected (${health.demo_mode ? "Demo" : "Trained"})`
                : "Connecting"}
            </span>
          </div>

          {/* Dark / Light Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Minimalist Medical Disclaimer */}
      <div className="border-t border-slate-200/70 bg-slate-50/90 px-4 py-1 text-center text-[11px] text-slate-500 dark:border-slate-800/70 dark:bg-slate-950/50 dark:text-slate-400">
        Decision-support &amp; screening tool only — not a replacement for licensed
        medical professionals.
      </div>
    </header>
  );
}

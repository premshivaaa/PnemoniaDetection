"use client";

import React from "react";
import { Layers } from "lucide-react";
import type { DamageBreakdown } from "@/types/analysis";

interface SeverityBreakdownProps {
  breakdown: DamageBreakdown;
}

export function SeverityBreakdown({ breakdown }: SeverityBreakdownProps) {
  const rows = [
    {
      label: "Healthy Tissue",
      value: breakdown.healthy_tissue,
      barColor: "bg-emerald-500",
      textColor: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Mild Damage",
      value: breakdown.mild_damage,
      barColor: "bg-amber-400",
      textColor: "text-amber-600 dark:text-amber-400",
    },
    {
      label: "Moderate Damage",
      value: breakdown.moderate_damage,
      barColor: "bg-orange-500",
      textColor: "text-orange-600 dark:text-orange-400",
    },
    {
      label: "Severe Damage",
      value: breakdown.severe_damage,
      barColor: "bg-rose-500",
      textColor: "text-rose-600 dark:text-rose-400",
    },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#111827]">
      <div className="mb-4 flex items-center gap-2">
        <Layers className="h-4 w-4 text-emerald-500" />
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Tissue Damage Breakdown
        </h3>
      </div>

      <div className="space-y-3.5">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                {row.label}
              </span>
              <span className={`font-mono font-semibold ${row.textColor}`}>
                {row.value.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-500 ${row.barColor}`}
                style={{ width: `${Math.min(100, Math.max(0, row.value))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

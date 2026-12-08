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
      textColor: "text-emerald-300",
    },
    {
      label: "Mild Damage",
      value: breakdown.mild_damage,
      barColor: "bg-amber-400",
      textColor: "text-amber-300",
    },
    {
      label: "Moderate Damage",
      value: breakdown.moderate_damage,
      barColor: "bg-orange-500",
      textColor: "text-orange-300",
    },
    {
      label: "Severe Damage",
      value: breakdown.severe_damage,
      barColor: "bg-rose-500",
      textColor: "text-rose-300",
    },
  ];

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5 shadow-lg">
      <div className="mb-4 flex items-center gap-2">
        <Layers className="h-4 w-4 text-emerald-400" />
        <h3 className="text-sm font-semibold text-slate-100">
          Severity &amp; Tissue Damage Breakdown
        </h3>
      </div>

      <div className="space-y-3.5">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">{row.label}</span>
              <span className={`font-mono font-semibold ${row.textColor}`}>
                {row.value.toFixed(1)}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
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

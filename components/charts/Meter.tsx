"use client";

import { memo } from "react";
import { BarChart } from "./bar-chart";
import { Bar } from "./bar";
import { cn } from "@/lib/utils";

/** One category, normalized to an explicit domain. The track reserves
 * its final dimensions before the responsive chart measures its parent. */
export const Meter = memo(function Meter({ value, max = 100, label, className, height = 6 }: {
  value: number | null;
  max?: number;
  label: string;
  className?: string;
  height?: number;
}) {
  const visible = value !== null && Number.isFinite(value) && Number.isFinite(max) && max > 0;
  const n = visible ? Math.min(max, Math.max(0, value)) : 0;
  return <div role={visible ? "meter" : "img"} aria-label={visible ? label : label + " unavailable"}
    aria-valuemin={visible ? 0 : undefined} aria-valuemax={visible ? max : undefined}
    aria-valuenow={visible ? n : undefined} data-chart="meter"
    className={cn("min-w-0 overflow-hidden rounded-full bg-white/10 pointer-events-none", className)}
    style={{ height }}>
    {visible && n > 0 && <div aria-hidden="true" style={{ height: 16, transformOrigin: "top", transform: "scaleY(" + height / 16 + ")" }}>
      <BarChart data={[{ label, value: n }]} xDataKey="label" accessibility={false}
        className="h-full" aspectRatio="" orientation="horizontal" animationDuration={0}
        valueDomain={[0, max]} barGap={0} margin={{ top: 0, left: 0, right: 0, bottom: 0 }}>
        <Bar dataKey="value" fill="#f9ffe5" lineCap={0} animate={false} />
      </BarChart>
    </div>}
  </div>;
});

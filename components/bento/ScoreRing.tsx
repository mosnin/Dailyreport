"use client";

import { RingChart } from "@/components/charts/ring-chart";
import { Ring } from "@/components/charts/ring";

export function ScoreRing({
  value, size = 96, stroke = 9, children, animate = true, label = "Progress",
}: {
  value: number;
  color?: string;
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
  track?: string;
  label?: string;
  animate?: boolean;
}) {
  const score = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center align-middle"
      style={{ width: size, height: size }} data-chart="progress">
      <RingChart data={[{ value: score, maxValue: 100, label, color: "var(--chart-1)" }]}
        size={size} padding={1} baseInnerRadius={size / 2 - stroke - 1} strokeWidth={stroke}
        accessibility={{ label, explorer: false, formatValue: n => Math.round(n) + "%" }}>
        <Ring index={0} showGlow={false} animate={animate} />
      </RingChart>
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

"use client";

import { CategoryChart, LineTrend, PieBreakdown, RadarComparison } from "@/components/charts/Charts";

export type ChartSpec = {
  type: "bar" | "line" | "pie" | "radar";
  title: string;
  description?: string;
  data: Record<string, unknown>[];
  xKey?: string;
  dataKeys?: string[];
  nameKey?: string;
  valueKey?: string;
  radarKeys?: string[];
  radarNameKey?: string;
};

function Breakdown({ chart }: { chart: ChartSpec }) {
  const { title, data, xKey, dataKeys, nameKey, valueKey, radarKeys, radarNameKey } = chart;
  if (!Array.isArray(data) || !data.length || data.some(row => !row || typeof row !== "object")) return null;
  const keys = (values: string[]) => values.filter(key => typeof key === "string").map(key => ({ key, name: key }));
  if (chart.type === "line" && xKey && dataKeys?.length) {
    return <LineTrend title={title} data={data} xKey={xKey} series={keys(dataKeys)} />;
  }
  if (chart.type === "bar" && xKey && dataKeys?.length) {
    return <CategoryChart title={title} data={data} xKey={xKey} series={keys(dataKeys)} />;
  }
  if (chart.type === "pie" && nameKey && valueKey) {
    const parts = data.map(d => ({ label: String(d[nameKey] ?? ""), value: Number(d[valueKey]) }));
    return <PieBreakdown title={title} data={parts} />;
  }
  if (chart.type === "radar" && radarNameKey && radarKeys?.length) {
    const peak = Math.max(1, ...data.flatMap(d => radarKeys.map(k => Number(d[k])).filter(Number.isFinite)));
    return <RadarComparison data={data} metric={radarNameKey} title={title} max={peak} series={keys(radarKeys)} />;
  }
  return <p className="chart-empty">No values to compare.</p>;
}

export function ChartBlock({ chart }: { chart: ChartSpec }) {
  return (
    <figure className="mt-3 space-y-2 rounded-xl border border-border bg-card p-4">
      <figcaption>
        <p className="text-sm font-semibold">{chart.title}</p>
        {chart.description && <p className="text-xs text-muted-foreground">{chart.description}</p>}
      </figcaption>
      <Breakdown chart={chart} />
    </figure>
  );
}

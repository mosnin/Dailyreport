"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Pressable } from "@/components/ui/button";
import { LineChart } from "./line-chart";
import { ParticleLine } from "./particle-line";
import { ChartTooltip } from "./tooltip";
import { Grid } from "./grid";
import { XAxis } from "./x-axis";
import { YAxis } from "./y-axis";
import { BarChart } from "./bar-chart";
import { Bar } from "./bar";
import { BarXAxis } from "./bar-x-axis";
import { BarYAxis } from "./bar-y-axis";
import { ScatterChart, Scatter } from "./scatter-chart";
import { RadarChart } from "./radar-chart";
import { RadarGrid } from "./radar-grid";
import { RadarArea } from "./radar-area";
import { RadarAxis } from "./radar-axis";
import { RadarLabels } from "./radar-labels";
import { PieChart } from "./pie-chart";
import { PieSlice } from "./pie-slice";

// Bklit's particle renderer requires hex colour stops. These are the
// matching light and graphite scales used by the CSS chart tokens.
const LIGHT = ["#cdd2bf", "#f9ffe5", "#e6ead9", "#ffffff"];
const GRAPHITE = ["#727570", "#afb2ac", "#888c85", "#d4d7d0"];
const palette = ["#f9ffe5", "#a7aba2", "#717471", "#ffffff", "#c4c7bf", "#8b9085", "#d6dbc5"];
const ink = (i: number) => palette[i % palette.length];
const shortDay = new Intl.DateTimeFormat("en-US", {month:"short",day:"numeric"});
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const numeric = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const label = (v: unknown, suffix = "") => numeric(v) ? number.format(v) + suffix : "—";
type Row = Record<string, unknown>;
type Series = { key: string; name: string; color?: string };
type Domain = [number, number];
type TrendProps = {
  data: Row[];
  xKey?: string;
  series: Series[];
  height?: number;
  domain?: Domain;
  suffix?: string;
  title?: string;
  detail?: (row: Row) => ReactNode;
  /** Show a data table with the matching date for each visible series. */
  tableDate?: (row: Row, seriesKey: string) => string;
};

function unchangedDomain(values: number[], requested?: Domain): Domain | undefined {
  if (!requested) return undefined;
  return values.reduce<Domain>(([min, max], value) =>
    [Math.min(min, value), Math.max(max, value)], requested);
}

function toDate(value: unknown) {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value;
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d(?:T.*)?$/.test(value)) return null;
  const d = new Date(value.length === 10 ? value + "T12:00:00" : value);
  return Number.isFinite(d.getTime()) ? d : null;
}

function NoPoints() {
  return <p className="chart-empty">No entries in this period.</p>;
}

function Key({ series, hidden, onToggle, chronological }: {
  chronological?: boolean;
  series: Series[];
  hidden?: string[];
  onToggle?: (key: string) => void;
}) {
  if (series.length < 2) return null;
  const choices = series.map((s, i) => {
    const swatch = <><i style={{ background: ink(i) }} />{s.name}</>;
    if (!onToggle) return <span key={s.key}>{swatch}</span>;
    const visible = !hidden?.includes(s.key);
    return (
      <Pressable key={s.key} type="button" aria-pressed={visible}
        disabled={visible && hidden?.length === series.length - 1}
        onClick={() => onToggle(s.key)}>{swatch}</Pressable>
    );
  });
  return <div className="chart-key">{chronological ? choices.reverse() : choices}</div>;
}

// Empty values stay empty. Date-only entries are local noon so labels do
// not slip backwards one day west of Greenwich. For ordered non-date labels,
// use ordinal slots internally and expose only the original human labels.
export function LineTrend({ data, xKey = "label", series, height = 240, domain, suffix = "", title, detail, tableDate }: TrendProps) {
  const [muted, setMuted] = useState<string[]>([]);
  const hidden = muted.filter(key => series.some(s => s.key === key));
  const active = series.map((s, i) => ({ ...s, color: ink(i), primary: i === 0 }))
    .filter(s => hidden.length === series.length || !hidden.includes(s.key));
  // Bklit reads table columns in paint order, with the primary line on top.
  const layers = [...active].reverse();
  const chart = useMemo(() => {
    const base = data.map((entry, i) => {
      const date = toDate(entry.date) ?? toDate(entry[xKey]);
      const title = String(entry[xKey] ?? entry.date ?? i + 1);
      return { entry, date, title };
    });
    const chronological = base.every(r => r.date);
    if (chronological) base.sort((a, b) => a.date!.getTime() - b.date!.getTime());
    const distinct = chronological && new Set(base.map(r => r.date!.getTime())).size === base.length;
    return {
      rows: base.map(({ entry, date, title }, i) => ({
        ...entry,
        __displayLabel: title,
        __time: distinct ? date! : new Date(2000, 0, i + 1, 12),
      })),
      labels: base.map(r => r.title),
      ticks: base.map(r => r.date && toDate(r.title) ? shortDay.format(r.date) : r.title),
    };
  }, [data, xKey]);
  const rows = (point: Row) => (tableDate ? layers : active).map(s => ({
    color: s.color, label: s.name, value: label(point[s.key], suffix),
  }));
  const values = data.flatMap(d => active.map(s => d[s.key]).filter(numeric));
  if (!values.length && !hidden.length) return <NoPoints />;
  const name = title ?? active.map(s => s.name).join(", ");
  const scale = unchangedDomain(values, domain);
  const compact = height < 150;
  const singlePeriod = tableDate && layers.length === 1
    ? chart.rows.map(row => tableDate(row, layers[0].key))
    : undefined;
  const legend = <Key series={series} chronological={Boolean(tableDate)} hidden={hidden} onToggle={key => setMuted(
    hidden.includes(key) ? hidden.filter(k => k !== key) : [...hidden, key]
  )} />;

  return (
    <div className="chart-frame" data-chart="trend">
      {chart.rows.length === 1 ? (
        <div className="chart-single">
          <span>{chart.labels[0]}</span>
          {rows(chart.rows[0]).map((r, i) => <span key={i}>{r.label} <b>{r.value}</b></span>)}
          {detail?.(chart.rows[0])}
        </div>
      ) : !values.length ? <NoPoints /> : (
        <LineChart data={chart.rows} xDataKey="__time" valueDomain={scale} legend={legend}
          margin={{ top: compact ? 14 : 28, right: 24, bottom: 36, left: compact ? 24 : 39 }}
          style={{ height, touchAction: "pan-y" }} aspectRatio=""
          accessibility={{
            label: name, names: Object.fromEntries(active.map(s => [s.key, s.name])),
            table: tableDate ? "toggle" : "hidden",
            rowKey: "__displayLabel", rowLabel: "Period", cellLabel: tableDate,
            formatValue: v => label(v, suffix),
          }}>
          <Grid horizontal vertical={false} numTicksRows={compact ? 2 : 4}
            highlightRowValues={scale && scale[0] < 0 ? [0] : []}
            highlightRowStroke="var(--chart-label)" highlightRowStrokeDasharray="4 4" />
          {layers.map(s => (
            <ParticleLine key={s.key} dataKey={s.key} effect="assemble"
              density={s.primary ? 4 : 3} spread={s.primary ? 130 : 110}
              colors={s.primary ? LIGHT : GRAPHITE} stroke={s.color}
              strokeWidth={s.primary ? 2 : 1.5} />
          ))}
          <XAxis labels={singlePeriod ?? chart.ticks} tickMode="data" />
          {!compact && <YAxis orientation="left" labelGap={6} numTicks={4} />}
          <ChartTooltip dateLabels={singlePeriod ?? chart.labels} dotVariant="ring" rows={rows}
            content={detail && !singlePeriod ? ({ point }) => detail(point) : undefined} />
        </LineChart>
      )}
      {(chart.rows.length === 1 || !values.length) && legend}
    </div>
  );
}

export function AreaTrend({ dataKey, name, ...args }: Omit<TrendProps, "series"> &
  { dataKey: string; name: string; color?: string }) {
  return <LineTrend height={200} {...args} series={[{ key: dataKey, name }]} />;
}

export function CategoryChart({ data, xKey = "label", series, title, height = 240 }: TrendProps) {
  if (!data.length || !series.length) return <NoPoints />;
  return <div className="chart-frame" data-chart="bar">
    <div style={{ height }}>
      <BarChart data={data} xDataKey={xKey} aspectRatio="" className="h-full" accessibility={{ label: title }}>
        <Grid horizontal vertical={false} />
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} fill={ink(i)} lineCap={3} />)}
        <BarXAxis maxLabels={5} />
        <BarYAxis />
        <ChartTooltip rows={point => series.map((s, i) => ({ label: s.name, color: ink(i), value: label(point[s.key]) }))} />
      </BarChart>
    </div>
    <Key series={series} />
  </div>;
}

export function PieBreakdown({ data, title }: {
  data: { label: string; value: number }[]; title: string;
}) {
  const parts = data.filter(p => numeric(p.value) && p.value >= 0).map((p, i) => ({ ...p, color: ink(i) }));
  if (!parts.some(p => p.value > 0)) return <NoPoints />;
  return <div className="chart-round" data-chart="pie">
    <PieChart data={parts} size={204} innerRadius={67} padAngle={0.03} accessibility={{ label: title }}>
      {parts.map((part, index) => <PieSlice key={index} index={index} color={part.color} showGlow={false} />)}
    </PieChart>
    <div className="chart-key">{parts.map((part, i) =>
      <span key={i}><i style={{ background: part.color }} />{part.label} <b>{label(part.value)}</b></span>)}
    </div>
  </div>;
}

type NumericRange = Domain | ["auto", "auto"];
const bounds = (r?: NumericRange): Domain | undefined =>
  r && numeric(r[0]) && numeric(r[1]) ? [r[0], r[1]] : undefined;

// Millisecond ticks preserve fractional hours. No Date strings are shown to
// the reader. Keep all samples even when several share the same x value.
export function ScatterPlot({ data, xKey, yKey, xName, yName, height = 260, xDomain, yDomain }: {
  data: Row[]; xKey: string; yKey: string; xName: string; yName: string;
  color?: string; height?: number; xDomain?: NumericRange; yDomain?: NumericRange;
}) {
  const unit = 3_600_000;
  const points = data.filter(d => numeric(d[xKey]) && numeric(d[yKey]))
    .map(d => ({ ...d, __time: new Date(Number(d[xKey]) * unit) }))
    .sort((a,b) => a.__time.getTime() - b.__time.getTime());
  if (!points.length) return <NoPoints />;
  const x = unchangedDomain(data.map(d => d[xKey]).filter(numeric), bounds(xDomain));
  const y = unchangedDomain(data.map(d => d[yKey]).filter(numeric), bounds(yDomain));
  return <div className="chart-frame" data-chart="scatter">
    <div style={{ height }}><ScatterChart data={points} xDataKey="__time" aspectRatio="" className="h-full"
      xLimits={x && [x[0] * unit, x[1] * unit]} yLimits={y}
      margin={{ top: 20, right: 26, left: 36, bottom: 32 }}
      formatXLabel={d => label(d.getTime() / unit)}
      accessibility={{ label: xName + " and " + yName, rowKey: xKey, rowLabel: xName, names: { [yKey]: yName } }}>
      <Grid horizontal />
      <Scatter dataKey={yKey} fill={ink(0)} />
      <XAxis tickMode="domain" formatDomainTick={d => label(d.getTime() / unit)} numTicks={5} />
      <YAxis orientation="left" />
      <ChartTooltip showDatePill={false} content={({ point }) => <div className="px-3 py-2 text-xs">
        {xName} {label(point[xKey])} · {yName} {label(point[yKey])}
      </div>} />
    </ScatterChart></div>
    <p className="chart-unit">{xName}</p>
  </div>;
}

export function RadarComparison({ data, metric, series, height = 280, title, max = 100 }: {
  data: Row[]; metric: string; series: Series[]; height?: number; title: string; max?: number;
}) {
  if (data.length < 3 || !series.length) return <NoPoints />;
  const metrics = data.map((r, i) => ({ key: "m" + i, label: String(r[metric] ?? "") }));
  const sets = series.map(({ key, name }, i) => ({
    label: name,
    color: ink(i),
    values: Object.fromEntries(data.map((r, j) => [metrics[j].key, numeric(r[key]) ? 100 * r[key] / max : 0])),
  }));
  return <div className="chart-round" data-chart="radar">
    <RadarChart data={sets} metrics={metrics} size={height} margin={52}
      accessibility={{ label: title, formatValue: v => label(v * max / 100) }}>
      <RadarGrid showLabels={false} />
      <RadarAxis />
      {sets.map((s, i) => <RadarArea key={s.label} index={i} color={s.color} showGlow={false} />)}
      <RadarLabels offset={12} />
    </RadarChart>
    <Key series={series} />
  </div>;
}

export function RadarScores({ data, height }: { data: { area: string; score: number }[]; height?: number; color?: string }) {
  return <RadarComparison data={data} metric="area" height={height} title="Life areas"
    series={[{ key: "score", name: "Score" }]} />;
}

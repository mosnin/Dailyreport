"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import { useMemo } from "react";
import { addDays, format, parseISO, startOfWeek, subDays } from "date-fns";
import { HeatmapCells, HeatmapChart, HeatmapTooltip, HeatmapYAxis, type HeatmapColumn } from "./heatmap";
import { useToday } from "@/hooks/useReportCalendar";

type Reading = { date: string; value: number; detail: string };
const heat = ["#242523", "#595d57", "#a4a79e", "#f9ffe5"] as const;
const key = (date: Date) => format(date, "yyyy-MM-dd");

export function CalendarTrend({ readings, title, labels, level, days, end: through }: {
  readings: Reading[];
  title: string;
  labels: [string, string, string, string];
  level: (n: number) => 0 | 1 | 2 | 3;
  days: number;
  end?: string;
}) {
  const today = useToday();
  const end = through ?? today;
  const { cols, entries, first } = useMemo(() => {
    const last = parseISO(end);
    const first = subDays(last, days - 1);
    const entries = new Map(readings.filter(r => r.date >= key(first) && r.date <= end).map(r => [r.date, r]));
    const cols: HeatmapColumn[] = [];
    for (let week = startOfWeek(first); week <= last; week = addDays(week, 7)) {
      cols.push({ bin: cols.length, bins: Array.from({ length: 7 }, (_, bin) => {
        const date = addDays(week, bin);
        return { date, bin, count: entries.get(key(date))?.value ?? 0, outside: date < first || date > last };
      }) });
    }
    return { cols, entries, first };
  }, [readings, days, end]);
  return <figure data-chart="calendar" className="rq-calendar-chart">
    <figcaption className="text-xs text-muted-foreground">
      {format(first, "MMM d")} – {format(parseISO(end), "MMM d, yyyy")}
    </figcaption>
    <div aria-hidden="true">
      <HeatmapChart data={cols} gap={4} margin={{ left: 34, right: 1, top: 8, bottom: 8 }}
        accessibility={false} colorScale={n => heat[level(n ?? 0)]} animationDuration={420}>
        <HeatmapCells hideGhostCells={false} cornerRadius={4} inactiveOpacity={0.75} activeScale={1.04} />
        <HeatmapYAxis />
        <HeatmapTooltip formatLabel={(_n, date) => entries.get(key(date))?.detail || labels[0]} />
      </HeatmapChart>
    </div>
    <div className="chart-key" aria-hidden="true">{labels.map((label, i) =>
      <span key={label}><i style={{ background:heat[i] }} />{label}</span>
    )}</div>
    {entries.size > 0 && <details className="text-xs text-muted-foreground mt-3">
      <DisclosureTitle className="cursor-pointer w-fit py-1">{title} by day</DisclosureTitle>
      <dl className="max-h-60 overflow-y-auto">
        {[...entries.values()].sort((a,b) => b.date.localeCompare(a.date)).map(r =>
          <div key={r.date} className="flex gap-6 justify-between border-b border-border py-2">
            <dt className="shrink-0">{format(parseISO(r.date), "EEE, MMM d")}</dt>
            <dd className="text-foreground text-right">{r.detail}</dd>
          </div>
        )}
      </dl>
    </details>}
  </figure>;
}

export function EnergyHeatmap({ dayScores }: {
  dayScores: {date: string; score: number; keywords?: string[]}[];
}) {
  return <CalendarTrend title="Energy" days={60}
    labels={["No entry","1–3 Drained","4–6 Steady","7–10 Energized"]}
    level={n => n <= 0 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : 3}
    readings={dayScores.map(d => ({
      date: d.date,
      value: d.score,
      detail: [d.score + "/10", ...(d.keywords ?? [])].join(" · "),
    }))} />;
}

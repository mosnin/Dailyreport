"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { BentoCard } from "@/components/bento/BentoCard";
import { ChevronRight } from "@/components/icons";
import { Pressable } from "@/components/ui/button";
import { ScoreRing } from "@/components/bento/ScoreRing";

export const dayLabel = (day: string) => format(parseISO(day), "MMM d, yyyy");
export const countLabel = (n: number) => new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(n);

export function MetricHistory<T extends { date: string }>({
  rows,
  base,
  summary,
  onSelect,
}: {
  rows: T[];
  base: string;
  summary: (row: T) => string;
  onSelect?: (date: string) => void;
}) {
  const [visible, show] = useState(5);
  if (!rows.length) return null;
  const entries = rows.slice(-visible).reverse();
  return (
    <BentoCard className="rq-metric-history">
      <h2>Recent check-ins</h2>
      {entries.map((row) => {
        const content = (
          <>
            <time dateTime={row.date}>{dayLabel(row.date)}</time>
            <span>{summary(row)}</span>
            <ChevronRight size={18} />
          </>
        );
        return onSelect ? (
          <Pressable key={row.date} className="rq-history-item" onClick={() => onSelect(row.date)}>
            {content}
          </Pressable>
        ) : (
          <Link prefetch={false} key={row.date} className="rq-history-item" href={base + "?date=" + row.date}>
            {content}
          </Link>
        );
      })}
      {visible < rows.length && (
        <Pressable className="rq-text-link min-h-11" onClick={() => show(visible + 10)}>
          Show earlier check-ins
        </Pressable>
      )}
    </BentoCard>
  );
}

type Metric = { name: string; value: string; detail: string };
type Score = { score: number; needsData: boolean; factors: { label: string; value: string | number }[] };

export function MetricOverview({ name, area, metrics }: { name: string; area?: Score; metrics: Metric[] }) {
  if (!metrics.length && (!area || area.needsData)) return null;
  return (
    <BentoCard className="rq-metric-highlights">
      {area && !area.needsData && (
        <div className="rq-score-highlight">
          <ScoreRing value={area.score} size={74} stroke={5} label={name + " score"}>
            <strong>{Math.round(area.score)}</strong>
          </ScoreRing>
          <div>
            <span>{name} score</span>
            {area.factors.map((f) => (
              <small key={f.label}>
                {f.label} · {f.value}
              </small>
            ))}
          </div>
        </div>
      )}
      {metrics.map((m) => (
        <div key={m.name}>
          <span>{m.name}</span>
          <strong>{m.value}</strong>
          <small>{m.detail}</small>
        </div>
      ))}
    </BentoCard>
  );
}

export function MetricGraph({ title, children }: { title: string; children: ReactNode }) {
  return (
    <BentoCard className="rq-metric-graph">
      <h2>{title}</h2>
      {children}
    </BentoCard>
  );
}

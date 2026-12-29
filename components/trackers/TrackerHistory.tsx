"use client";

import { useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useQuery } from "@/lib/report-hooks";
import type { TrackerField } from "@/lib/trackers";
import { formatDateLabel } from "@/lib/utils";
import { isDay } from "@/lib/progress";
import { Input } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, ChevronDown } from "@/components/icons";
import { BentoCard } from "@/components/bento/BentoCard";
import { Skeleton } from "@/components/ui/skeleton";

function answer(f: TrackerField, v: unknown) {
  if (v == null || v === "") return "—";
  if (f.type === "boolean") return v === true || v === "true" ? "Yes" : "No";
  return String(v) + (f.unit ? " " + f.unit : "");
}

export function TrackerHistory({
  trackerId,
  fields,
  today,
}: {
  trackerId: Id<"trackers">;
  fields: TrackerField[];
  today: string;
}) {
  const header = useRef<HTMLHeadingElement>(null);
  const [windows, setWindows] = useState<string[]>([]);
  const through = windows.at(-1) || today;
  const results = useQuery(api.trackers.history, { trackerId, through });
  const older = results?.next;
  function page(next: string[]) {
    setWindows(next);
    header.current?.focus();
    header.current?.scrollIntoView({ block: "start" });
  }
  return (
    <BentoCard className="rq-history" delay={0.12}>
      <header>
        <h2 className="font-semibold" tabIndex={-1} ref={header}>
          History
        </h2>
        <label>
          Through
          <Input
            type="date"
            value={through}
            max={today}
            onChange={(e) => {
              const date = e.target.value;
              if (!date || date === today) setWindows([]);
              else if (isDay(date) && date < today) setWindows([date]);
            }}
          />
        </label>
      </header>
      <div role="status" className="sr-only">
        {results ? results.rows.length + (results.rows.length === 1 ? " entry shown through " : " entries shown through ") + formatDateLabel(through) : "Loading history"}
      </div>
      {!results ? (
        <Skeleton className="h-14 w-full" />
      ) : !results.rows.length ? (
        <p className="text-sm text-muted-foreground">
          {windows.length ? "No entries on or before this date." : "No entries yet."}
        </p>
      ) : (
        results.rows.map((row) => {
          const completed = fields.filter((f) => row.values?.[f.key] != null && row.values[f.key] !== "");
          const note = completed.find((f) => f.type === "text");
          const preview = note
            ? answer(note, row.values[note.key])
            : completed.map((f) => f.label + " " + answer(f, row.values[f.key])).join(" · ");
          return (
            <details key={row._id}>
              <summary>
                <time dateTime={row.date}>{formatDateLabel(row.date)}</time>
                <span className="truncate">{preview || "Check-in"}</span>
                <b>{row.scored === false ? "Unscored" : row.score + " / 100"}</b>
                <ChevronDown />
              </summary>
              <dl>
                {fields.map((f) => (
                  <div key={f.key}>
                    <dt>{f.label}</dt>
                    <dd>{answer(f, row.values?.[f.key])}</dd>
                  </div>
                ))}
              </dl>
            </details>
          );
        })
      )}
      {(older || windows.length > 0) && (
        <footer>
          {older && (
            <Pressable type="button" className="rq-text-link" onClick={() => page([...windows, older])}>
              <ArrowLeft /> Older
            </Pressable>
          )}
          {!!windows.length && (
            <Pressable
              type="button"
              className="rq-text-link ml-auto"
              onClick={() => page(windows.slice(0, -1))}
            >
              {windows.length === 1 ? "Latest" : "Newer"} <ArrowRight />
            </Pressable>
          )}
        </footer>
      )}
    </BentoCard>
  );
}

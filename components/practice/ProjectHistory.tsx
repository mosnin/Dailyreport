"use client";
import type { Doc } from "@/convex/_generated/dataModel";
import { format, parseISO } from "date-fns";
import { useState } from "react";
import { AreaTrend } from "@/components/charts/Charts";
import { Pressable } from "@/components/ui/button";
import { isDay } from "@/lib/progress";

type Update = Doc<"projectUpdates">;
export function ProjectHistory({ items, projects }: { items: Update[]; projects?: Doc<"projects">[] }) {
  const [limit, more] = useState(5);
  const log = items
    .filter((u) => isDay(u.date))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const totals = new Map<string, number>();
  for (const u of log) if (!totals.has(u.date)) totals.set(u.date, u.progress);
  const values = Array.from(totals, ([date, progress]) => ({ date, progress })).reverse();
  const labels = new Map(projects?.map((p) => [p._id, p.title]));
  if (!log.length) return <p className="text-sm text-muted-foreground">No updates yet.</p>;
  return (
    <div className="rq-project-history">
      {!projects && values.length >= 2 && (
        <AreaTrend
          data={values}
          dataKey="progress"
          name="Progress"
          suffix="%"
          domain={[0, 100]}
          height={180}
        />
      )}
      {log.slice(0, limit).map((u) => (
        <article key={u._id}>
          {projects && <h3>{labels.get(u.projectId) ?? "Project"}</h3>}
          <div>
            <time dateTime={u.date}>{format(parseISO(u.date), "MMM d, yyyy")}</time>
            <span>{u.progress}%</span>
            {u.hoursSpent != null && <span>{u.hoursSpent} h</span>}
          </div>
          {u.note && <p>{u.note}</p>}
        </article>
      ))}
      {log.length > limit && (
        <Pressable className="rq-text-link min-h-11" onClick={() => more(limit + 10)}>
          Earlier updates
        </Pressable>
      )}
    </div>
  );
}

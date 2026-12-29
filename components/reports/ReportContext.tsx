"use client";

import Link from "next/link";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Collapsible } from "@cloudflare/kumo/primitives/collapsible";
import { useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Pressable } from "@/components/ui/button";
import { ArrowUpRight, BookOpen, Check, ChevronDown, NotebookPen, Plus } from "@/components/icons";
import { excerpt } from "@/lib/find";

function count(n: number, unit: string, plural = unit + "s") {
  return n + " " + (n === 1 ? unit : plural);
}
const weekday = (value: string) => format(parseISO(value), "EEE, MMM d");

export function ReportContext({
  userId,
  start,
  weekly = false,
  text,
  onChange,
  disabled,
}: {
  userId: Id<"users">;
  start: string;
  weekly?: boolean;
  text: string;
  onChange: (text: string) => void;
  disabled?: boolean;
}) {
  const data = useQuery(api.reports.reviewContext, { userId, start, weekly });
  const [limit, setLimit] = useState(5);
  const [insertion, remember] = useState<{ before: string; after: string }>();
  if (!data) return null;
  const { daily, plan, previous, trackers, loggedDays, sessions, goals, week } = data;
  const study = sessions.reduce((n, item) => n + item.minutes, 0);
  if (!plan && !daily.length && !sessions.length && !trackers && !goals.length) return null;
  const line = study
    ? "Studied for " +
      count(study, "minute") +
      " · " +
      [...new Set(sessions.map((s) => s.title))].join(", ") +
      "."
    : "";
  const canUndo = insertion?.after === text;
  const included = !!line && text.split("\n").includes(line);
  const summary = [
    weekly && count(daily.length, "report"),
    !!goals.length && count(goals.length, "goal"),
    !!sessions.length && study + " min studied",
    !!trackers && (weekly ? count(loggedDays, "day") + " tracked" : count(trackers, "tracker") + " logged"),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Collapsible.Root className="journal-context">
      <Collapsible.Trigger type="button" className="journal-context-toggle">
        <span>{weekly ? "Look back at the week" : plan ? "Previous plan" : "Activity for this day"}</span>
        <small>{summary || weekday(previous)}</small>
        <ChevronDown size={16} />
      </Collapsible.Trigger>
      <Collapsible.Panel>
        <div className="journal-sources">
          {plan && (
            <section>
              <Link
                className="rq-text-link"
                prefetch={false}
                href={"/reports/" + (weekly ? "weekly" : "daily") + "?date=" + previous}
              >
                <NotebookPen />
                {weekly ? "Previous week’s plan" : "Plan from " + weekday(previous)}
                <ArrowUpRight />
              </Link>
              <p>{excerpt(plan)}</p>
            </section>
          )}
          {!!goals.length && (
            <section>
              <Link href={"/goals?week=" + week} className="rq-text-link">
                Weekly goals
                <ArrowUpRight />
              </Link>
              <ul>
                {goals.map((g) => (
                  <li key={g.id} className="flex items-start gap-3 justify-between py-2">
                    <span>{g.title}</span>
                    <span className="text-muted-foreground text-sm">{g.done ? "Complete" : "Open"}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!!daily.length && (
            <section>
              <h2>Daily reports</h2>
              {daily.map((report) => (
                <Link
                  prefetch={false}
                  key={report.date}
                  className="journal-source"
                  href={"/reports/daily?date=" + report.date}
                >
                  <span>
                    <strong>{weekday(report.date)}</strong>
                    {report.text && <span>{excerpt(report.text)}</span>}
                  </span>
                  <ArrowUpRight size={16} />
                </Link>
              ))}
            </section>
          )}
          {!!sessions.length && (
            <section>
              <h2>
                <BookOpen size={17} /> Study notes
              </h2>
              {sessions.slice(0, limit).map((s) => (
                <div className="journal-source-group" key={s.id}>
                  <Link
                    prefetch={false}
                    className="journal-source"
                    href={"/reports/education?entry=" + encodeURIComponent(s.id)}
                  >
                    <span>
                      <strong>{s.title}</strong>
                      <small>
                        {weekly && weekday(s.date) + " · "}
                        {s.minutes} min
                      </small>
                      {s.text && <span>{excerpt(s.text)}</span>}
                    </span>
                    <ArrowUpRight size={16} />
                  </Link>
                  {s.topic && (
                    <Link
                      prefetch={false}
                      className="rq-text-link"
                      href={"/learn?topic=" + encodeURIComponent(s.topic) + "#pages"}
                    >
                      Open learning page
                      <ArrowUpRight />
                    </Link>
                  )}
                </div>
              ))}
              {limit < sessions.length && (
                <Pressable type="button" className="rq-text-link" onClick={() => setLimit((v) => v + 8)}>
                  More notes
                </Pressable>
              )}
              {line && (
                <div className="journal-summary">
                  <p>{line}</p>
                  <Pressable
                    type="button"
                    className="rq-text-link"
                    disabled={disabled || (included && !canUndo)}
                    aria-pressed={included}
                    onClick={() => {
                      if (canUndo) {
                        onChange(insertion.before);
                        remember(undefined);
                        return;
                      }
                      const after = text + (text && !text.endsWith("\n") ? "\n" : "") + line;
                      remember({ before: text, after });
                      onChange(after);
                    }}
                  >
                    {included ? (
                      <>
                        <Check />
                        {canUndo ? "Undo addition" : "In draft"}
                      </>
                    ) : (
                      <>
                        <Plus />
                        Add summary to draft
                      </>
                    )}
                  </Pressable>
                </div>
              )}
            </section>
          )}
          {!!trackers && (
            <Link href="/analytics" className="rq-text-link">
              {count(trackers, "tracker entry", "tracker entries")} · View trends
              <ArrowUpRight />
            </Link>
          )}
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}

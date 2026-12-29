"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Button, Pressable } from "@/components/ui/button";
import { Form, Input, Textarea } from "@/components/ui/fields";
import { Skeleton } from "@/components/ui/skeleton";
import { BentoCard } from "@/components/bento/BentoCard";
import { toast } from "@/components/ui/notifications";
import { ChevronLeft, ChevronRight, Check } from "@/components/icons";
import type { Values } from "@/lib/metrics";
import { useSearchParams } from "next/navigation";
import { isDay, shiftDay } from "@/lib/progress";
import { todayString } from "@/lib/utils";

export function useCheckInDay() {
  const selected = useSearchParams().get("date") ?? "";
  const today = todayString();
  const day = isDay(selected) && selected <= today ? selected : today;
  function navigate(date: string) {
    if (!isDay(date) || date > today) return;
    const url = new URL(window.location.href);
    if (date === today) url.searchParams.delete("date");
    else url.searchParams.set("date", date);
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  return { date: day, navigate };
}

type Field = {
  key: string;
  title: string;
  kind: "scale" | "text" | "number" | "notes";
  min?: number;
  max?: number;
  hint?: string;
};
export type Group = { title: string; fields: Field[] };
type Edits = Record<string, { text: string; before?: number | string }>;
type Args = {
  date: string;
  clear: string[];
  expected: Values;
} & Record<string, unknown>;
type Props = {
  date: string;
  entries: Record<string, unknown> | null | undefined;
  sections: Group[];
  save: (args: Args) => Promise<unknown>;
  navigate: (date: string) => void;
  action: string;
};

function Rating({
  question,
  value,
  onChange,
}: {
  question: string;
  value: string;
  onChange: (n: string) => void;
}) {
  return (
    <fieldset className="rq-scale-row">
      <legend>{question}</legend>
      <div className="rq-scale">
        {Array.from({ length: 10 }, (_, i) => {
          const n = String(i + 1),
            active = n === value;
          return (
            <Pressable key={n} type="button" aria-pressed={active} onClick={() => onChange(active ? "" : n)}>
              {n}
            </Pressable>
          );
        })}
      </div>
    </fieldset>
  );
}

export function CheckIn({ date, entries, sections, save, navigate, action }: Props) {
  const today = todayString();
  const [drafts, keep] = useState<Record<string, Edits>>({});
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [ack, confirm] = useState<{ day: string; base: Props["entries"]; next: Record<string, unknown> }>();
  const stored = ack?.day === date && ack.base === entries ? ack.next : entries;
  const edits = drafts[date] ?? {};
  const fields = sections.flatMap((g) => g.fields);
  const initial = (k: string) => {
    const v = stored?.[k];
    return typeof v === "string" || typeof v === "number" ? v : undefined;
  };
  const value = (key: string) => edits[key]?.text ?? String(initial(key) ?? "");
  const stale = (key: string) =>
    !!edits[key] && edits[key].before !== initial(key) && value(key) !== String(initial(key) ?? "");
  const dirty = fields.some((f) => value(f.key) !== String(initial(f.key) ?? ""));
  const filled = fields.some((f) => value(f.key).trim());
  const conflict = fields.some((f) => stale(f.key));
  function change(key: string, text: string, reset = false) {
    const next = { ...edits };
    const before =
      !reset && edits[key] && value(key) !== String(initial(key) ?? "") ? edits[key].before : initial(key);
    if (text === String(initial(key) ?? "")) delete next[key];
    else next[key] = { text, before };
    keep((d) => ({ ...d, [date]: next }));
    fail("");
  }
  function move(day: string) {
    fail("");
    navigate(day);
  }
  function render(field: Field) {
    const { key, kind, title, min, max, hint } = field;
    const current = value(key);
    return (
      <div key={key} className={kind === "scale" || kind === "notes" ? "col-span-full" : ""}>
        {kind === "scale" ? (
          <Rating question={title} value={current} onChange={(text) => change(key, text)} />
        ) : (
          <label>
            {title}
            {kind === "notes" ? (
              <Textarea
                rows={3}
                placeholder={hint}
                value={current}
                onChange={(e) => change(key, e.target.value)}
              />
            ) : (
              <Input
                value={current}
                onChange={(e) => change(key, e.target.value)}
                min={min}
                max={max}
                type={kind}
                step={kind === "number" ? "any" : undefined}
                inputMode={kind === "number" ? "decimal" : undefined}
                placeholder={hint}
              />
            )}
          </label>
        )}
        {stale(key) && (
          <div role="alert" className="rq-conflict">
            <p>Latest saved answer · {String(initial(key) ?? "Cleared")}</p>
            <Pressable
              type="button"
              className="rq-text-link min-h-11"
              onClick={() => change(key, String(initial(key) ?? ""), true)}
            >
              Use saved
            </Pressable>
            <Pressable
              type="button"
              className="rq-text-link min-h-11"
              onClick={() => change(key, current, true)}
            >
              Keep my edit
            </Pressable>
          </div>
        )}
      </div>
    );
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dirty || !filled || conflict || busy) return;
    const expected: Values = {},
      changes: Values = {},
      clear: string[] = [];
    for (const { key, kind } of fields) {
      if (!edits[key] || value(key) === String(initial(key) ?? "")) continue;
      expected[key] = initial(key);
      const text = value(key).trim();
      if (!text) clear.push(key);
      else changes[key] = kind === "number" || kind === "scale" ? Number(text) : text;
    }
    wait(true);
    fail("");
    try {
      await save({ date, ...changes, clear, expected });
      // Keep the confirmed values visible while the current query refreshes.
      const acknowledged = { ...stored, ...changes };
      for (const key of clear) delete acknowledged[key];
      confirm({ day: date, base: entries, next: acknowledged });
      keep((old) => ({ ...old, [date]: {} }));
      toast.success(action + " saved.");
    } catch {
      fail("We couldn’t confirm the save. Check your entries and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="rq-checkin">
      <nav className="rq-gift-days" aria-label="Check-in date">
        <Pressable
          className="rq-icon"
          disabled={busy}
          aria-label="Previous day"
          onClick={() => move(shiftDay(date, -1))}
        >
          <ChevronLeft />
        </Pressable>
        <label className="rq-day-field">
          <span aria-live="polite">{format(parseISO(date), "EEE, MMM d, yyyy")}</span>
          <Input
            type="date"
            aria-label="Check-in date"
            value={date}
            max={today}
            disabled={busy}
            onChange={(e) => move(e.target.value)}
          />
        </label>
        <Pressable
          className="rq-icon"
          disabled={busy || date >= today}
          aria-label="Next day"
          onClick={() => move(shiftDay(date, 1))}
        >
          <ChevronRight />
        </Pressable>
        {date !== today && (
          <Pressable className="rq-text-link min-h-11" disabled={busy} onClick={() => move(today)}>
            Today
          </Pressable>
        )}
      </nav>
      {entries === undefined ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Form onSubmit={submit}>
          <fieldset disabled={busy} className="grid gap-4 min-w-0">
            {sections.map((g) => (
              <BentoCard key={g.title}>
                <h2>{g.title}</h2>
                <div className="rq-metrics">{g.fields.map(render)}</div>
              </BentoCard>
            ))}
          </fieldset>
          <div className="rq-checkin-footer">
            <p role="status">
              {error ||
                (conflict ? (
                  "Choose which answers to keep above."
                ) : dirty && !filled ? (
                  "Keep one answer to save this check-in."
                ) : busy ? (
                  "Saving…"
                ) : !dirty && stored ? (
                  <>
                    <Check size={16} /> Saved
                  </>
                ) : dirty ? (
                  "Unsaved changes"
                ) : (
                  ""
                ))}
            </p>
            <Button type="submit" disabled={busy || conflict || !filled || !dirty}>
              {busy ? "Saving…" : "Save check-in"}
            </Button>
          </div>
        </Form>
      )}
    </div>
  );
}

"use client";

import { useToday } from "@/hooks/useReportCalendar";
import { goalPeriods } from "@/lib/periods";

import { useState } from "react";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import type { Id, Doc } from "@/convex/_generated/dataModel";
import { useMutation, useQuery } from "@/lib/report-hooks";
import {
  periodLabel,
  nextPeriodKey,
  previousPeriodKey,
  type GoalCategory,
} from "@/lib/utils";
import { Segments } from "@/components/ui/segments";
import { Skeleton } from "@/components/ui/skeleton";
import { Button, Pressable } from "@/components/ui/button";
import { Input, Form } from "@/components/ui/fields";
import { toast } from "@/components/ui/notifications";
import { Confirm } from "@/components/ui/confirm";
import { Meter } from "@/components/charts/Meter";
import { BentoCard } from "@/components/bento/BentoCard";
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  Plus,
  NotebookPen,
} from "@/components/icons";

const horizons = [
  { value: "weekly", label: "Week" },
  { value: "monthly", label: "Month" },
  { value: "quarterly", label: "Quarter" },
  { value: "yearly", label: "Year" },
] as const;
const examples: Record<GoalCategory, string> = {
  weekly: "Explain a new concept from memory",
  monthly: "Complete the first three lessons",
  quarterly: "Present an independent project",
  yearly: "Build a portfolio of original work",
};

function Goal({ item }: { item: Doc<"goals"> }) {
  const toggle = useMutation(api.goals.toggle);
  const remove = useMutation(api.goals.remove);
  const revise = useMutation(api.goals.updateTitle);
  const [edit, setEdit] = useState<{ original: string; title: string } | null>(null);
  const [busy, wait] = useState(false);
  const [failed, fail] = useState(false);
  if (edit)
    return (
      <Form
        className="flex gap-3 flex-wrap items-center py-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !edit.title.trim()) return;
          wait(true);
          fail(false);
          try {
            await revise({ goalId: item._id, title: edit.title.trim(), expectedTitle: edit.original });
            toast.success("Goal updated.");
            setEdit(null);
          } catch {
            fail(true);
          } finally {
            wait(false);
          }
        }}
      >
        <Input
          autoFocus
          required
          disabled={busy}
          className="rq-goal-input"
          aria-label="Goal title"
          value={edit.title}
          onChange={(e) => setEdit({ ...edit, title: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Escape" && !busy) setEdit(null);
          }}
        />
        <Button type="submit" disabled={busy || item.title !== edit.original || !edit.title.trim()}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
        <Button type="button" variant="secondary" disabled={busy} onClick={() => setEdit(null)}>
          Cancel
        </Button>
        {(failed || item.title !== edit.original) && (
          <p className="w-full text-sm" role="alert">
            {item.title !== edit.original
              ? "This goal changed elsewhere. Copy your edits, then reopen it to see the latest version."
              : "We couldn’t save this goal. Try again."}
          </p>
        )}
      </Form>
    );
  return (
    <div className="rq-goal-row">
      <Pressable
        type="button"
        disabled={busy}
        aria-pressed={item.completed}
        onClick={async () => {
          if (busy) return;
          wait(true);
          try {
            await toggle({ goalId: item._id, completed: !item.completed });
            toast.success(item.completed ? "Goal reopened." : "Goal completed.");
          } catch {
            toast.error("We couldn’t save this goal. Try again.");
          } finally {
            wait(false);
          }
        }}
      >
        <i aria-hidden="true">{item.completed && <Check size={14} />}</i>
        <span>{item.title}</span>
      </Pressable>
      <Pressable
        disabled={busy}
        aria-label={"Edit goal " + item.title}
        className="rq-icon"
        onClick={() => {
          fail(false);
          setEdit({ original: item.title, title: item.title });
        }}
      >
        <Pencil />
      </Pressable>
      <Confirm
        title="Delete this goal?"
        detail={"This permanently deletes “" + item.title + "”. Linked projects and study sessions stay in your account."}
        onConfirm={async () => {
          await remove({ goalId: item._id, expectedTitle: item.title });
          toast.success("Goal deleted.");
        }}
        label={"Delete goal " + item.title}
        action="Delete goal"
        className="rq-icon"
        disabled={busy}
      >
        <Trash2 />
      </Confirm>
    </div>
  );
}

export function GoalSection({
  userId,
  start,
  category: initial = "weekly",
}: {
  userId: Id<"users">;
  start?: string;
  category?: GoalCategory;
}) {
  const [category, select] = useState<GoalCategory>(initial);
  const [periods, navigate] = useState<Partial<Record<GoalCategory, string>>>({ [initial]: start });
  const today = useToday();
  const currentPeriods = goalPeriods(today);
  const current = currentPeriods[category];
  const periodKey = periods[category] ?? current;
  const label = periodLabel(category, periodKey);
  const key = category + "-" + periodKey;
  const [drafts, keep] = useState<Record<string, string>>({});
  const text = drafts[key] ?? "";
  const [pending, wait] = useState("");
  const [error, fail] = useState("");
  const add = useMutation(api.goals.add);
  const goals = useQuery(api.goals.list, { userId, category, periodKey });
  const done = goals?.filter((g) => g.completed).length ?? 0;
  const summary = useQuery(api.goals.getCurrentSummary, { userId, today });
  const active = horizons.filter((h) => summary?.[h.value]?.total);
  const previous = previousPeriodKey(category, periodKey);
  const next = nextPeriodKey(category, periodKey);
  function visit(date: string | null) {
    if (date) navigate((p) => ({ ...p, [category]: date }));
  }
  return (
    <>
      <Segments
        options={horizons}
        label="Goal period"
        value={category}
        onChange={select}
        className="rq-horizons"
      />
      <nav className="rq-gift-days mt-4" aria-label="Choose dates">
        <Pressable
          className="rq-icon"
          disabled={!previous}
          aria-label="Previous period"
          onClick={() => visit(previous)}
        >
          <ChevronLeft />
        </Pressable>
        <h2 aria-live="polite">{label}</h2>
        <Pressable className="rq-icon" disabled={!next} aria-label="Next period" onClick={() => visit(next)}>
          <ChevronRight />
        </Pressable>
        {periodKey !== current && (
          <Pressable className="rq-text-link min-h-11" onClick={() => visit(current)}>
            Current
          </Pressable>
        )}
      </nav>
      <BentoCard>
        <Form
          className="rq-add-goal"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!text.trim() || pending) return;
            wait(key);
            fail("");
            try {
              await add({ userId, periodKey, category, title: text.trim() });
              keep((d) => ({ ...d, [key]: "" }));
              toast.success("Goal added.");
            } catch {
              fail(key);
            } finally {
              wait("");
            }
          }}
        >
          <label htmlFor="goal-new">What do you want to accomplish?</label>
          <Input
            id="goal-new"
            value={text}
            onChange={(e) => keep({ ...drafts, [key]: e.target.value })}
            disabled={pending === key}
            required
            className="rq-goal-input"
            placeholder={examples[category]}
          />
          <Button type="submit" disabled={!text.trim() || !!pending}>
            <Plus size={16} />
            {pending === key ? "Adding…" : "Add goal"}
          </Button>
          {error === key && (
            <p role="alert" className="text-sm">
              We couldn’t confirm the save. Your draft is still here. Check the list before trying again.
            </p>
          )}
        </Form>
      </BentoCard>
      {!goals ? (
        <Skeleton className="mt-4 h-16" />
      ) : goals.length ? (
        <section className="mt-7">
          <div role="status" className="flex items-center gap-4 text-sm text-muted-foreground">
            {done} of {goals.length} complete
            <Meter label="Goals completed" value={done} max={goals.length} className="flex-1" />
          </div>
          <ul className="mt-3 divide-y divide-border">
            {goals.map((g) => (
              <li key={g._id}>
                <Goal item={g} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="mt-5 text-sm text-muted-foreground">No goals for these dates.</p>
      )}
      {category === "weekly" && (
        <div className="mt-6 flex gap-5 flex-wrap">
          {periodKey <= current && (
            <Link href={"/reports/weekly?date=" + periodKey} className="rq-text-link min-h-11">
              <NotebookPen />
              Weekly review
              <ArrowUpRight />
            </Link>
          )}
          {periodKey === current && (
            <Link href="/reports/daily" className="rq-text-link min-h-11">
              Daily report
              <ArrowUpRight />
            </Link>
          )}
        </div>
      )}
      {summary && active.length > 0 && (
        <section className="mt-8">
          <h2>Current goals</h2>
          <div className="mt-3 divide-y divide-border">
            {active.map(({ value, label }) => {
              const { total, completed } = summary[value];
              return (
                <Pressable
                  key={value}
                  className="rq-other-goals"
                  onClick={() => {
                    select(value);
                    navigate((p) => ({ ...p, [value]: currentPeriods[value] }));
                  }}
                >
                  <span>{label}</span>
                  <Meter label={label + " goals"} value={completed} max={total} className="flex-1" />
                  <span>
                    {completed} / {total}
                  </span>
                  <ChevronRight size={16} />
                </Pressable>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

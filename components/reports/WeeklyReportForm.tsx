"use client";

import { WaitingForSave } from "@/components/ui/save-feedback";
import { DisclosureTitle } from "@/components/ui/disclosure";
import { Collapsible } from "@cloudflare/kumo/primitives/collapsible";
import { useRef, useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useMutation } from "@/lib/report-hooks";
import { Button, Pressable } from "@/components/ui/button";
import { Form, Input, Textarea } from "@/components/ui/fields";
import { toast } from "@/components/ui/notifications";
import { Meter } from "@/components/charts/Meter";
import {
  CalendarDays,
  Check,
  ChevronDown,
  HeartPulse,
  Message,
  Plus,
  Puzzle,
  Target,
  Task,
  Trash2,
  Sunrise,
  type AppIcon,
} from "@/components/icons";
import { useReportDraft, clearDraft, SavedAnswers } from "./ReportDraft";
import { Choice } from "./Choice";
import { ReportContext } from "./ReportContext";
import { useReportCalendar } from "@/hooks/useReportCalendar";

type PersonMet = {
  id: string;
  name: string;
  goalRelated: boolean | null;
  notes: string;
};

type Problem = {
  id: string;
  title: string;
  solutions: string;
};

export type WeeklyReportResponses = {
  weekActivity: string;
  peopleMetThisWeek: PersonMet[];
  weeklyGoals: string[];
  emotionalDrain: string;
  problemsToSolve: Problem[];
  problemsSolvedThisWeek: string[];
  didAffirmations: boolean | null;
  nextWeekPlan: string;
};

function makeId() {
  return crypto.randomUUID();
}

function defaultResponses(): WeeklyReportResponses {
  return {
    weekActivity: "",
    peopleMetThisWeek: [],
    weeklyGoals: [],
    emotionalDrain: "",
    problemsToSolve: [],
    problemsSolvedThisWeek: [],
    didAffirmations: null,
    nextWeekPlan: "",
  };
}

function hydrateResponses(raw: Record<string, unknown>): WeeklyReportResponses {
  const d = defaultResponses();
  if (typeof raw.weekActivity === "string") d.weekActivity = raw.weekActivity;
  if (Array.isArray(raw.peopleMetThisWeek)) d.peopleMetThisWeek = raw.peopleMetThisWeek as PersonMet[];
  if (Array.isArray(raw.weeklyGoals)) d.weeklyGoals = raw.weeklyGoals as string[];
  if (typeof raw.emotionalDrain === "string") d.emotionalDrain = raw.emotionalDrain;
  if (Array.isArray(raw.problemsToSolve)) d.problemsToSolve = raw.problemsToSolve as Problem[];
  if (Array.isArray(raw.problemsSolvedThisWeek))
    d.problemsSolvedThisWeek = raw.problemsSolvedThisWeek as string[];
  if (typeof raw.didAffirmations === "boolean" || raw.didAffirmations === null)
    d.didAffirmations = raw.didAffirmations as boolean | null;
  if (typeof raw.nextWeekPlan === "string") d.nextWeekPlan = raw.nextWeekPlan;
  return d;
}

type Props = {
  weekStart: string;
  userId: Id<"users">;
  submittedAt: number | null;
  initialResponses?: Record<string, unknown>;
  draftBullets?: string[];
};

function Optional({
  label,
  prompt,
  icon: Icon,
  answered,
  children,
}: {
  label: string;
  prompt: string;
  icon: AppIcon;
  answered: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(answered);
  return (
    <Collapsible.Root className="journal-disclosure" open={open} onOpenChange={setOpen}>
      <Collapsible.Trigger type="button" aria-description={answered ? "Answered" : undefined}>
        <Icon size={17} />
        {label}
        {answered && (
          <span role="img" aria-label="Answered">
            <Check size={15} />
          </span>
        )}
        <ChevronDown size={15} />
      </Collapsible.Trigger>
      <Collapsible.Panel className="journal-extra">
        <p>{prompt}</p>
        {children}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}

function ShortList({
  rows,
  update,
  name,
  action,
}: {
  rows: string[];
  update: (rows: string[]) => void;
  name: string;
  action: string;
}) {
  return (
    <>
      {rows.map((entry, i) => (
        <div className="journal-inline" key={i}>
          <Input
            value={entry}
            placeholder={name}
            aria-label={name + " " + (i + 1)}
            onChange={(e) => {
              update(rows.map((v, index) => (index === i ? e.target.value : v)));
            }}
          />
          <Pressable
            type="button"
            aria-label={"Remove " + name.toLowerCase() + " " + (i + 1)}
            className="rq-icon"
            onClick={() => update(rows.filter((_, index) => index !== i))}
          >
            <Trash2 />
          </Pressable>
        </div>
      ))}
      <Pressable type="button" className="rq-text-link" onClick={() => update([...rows, ""])}>
        <Plus />
        {action}
      </Pressable>
    </>
  );
}

function Primary({
  id,
  icon: Icon,
  title,
  label,
  placeholder,
  value,
  change,
}: {
  id: string;
  icon: AppIcon;
  title: string;
  label: string;
  placeholder: string;
  value: string;
  change: (v: string) => void;
}) {
  const words = value.trim() ? value.trim().split(/\s+/).length : 0;
  return (
    <section className="journal-prompt">
      <div className="journal-prompt-heading">
        <span>
          <Icon size={16} />
          {label}
        </span>
        {words ? (
          <small>
            {words} {words === 1 ? "word" : "words"}
          </small>
        ) : (
          <small>Required</small>
        )}
      </div>
      <h2>
        <label htmlFor={id}>{title}</label>
      </h2>
      <div className="journal-text">
        <Textarea
          id={id}
          value={value}
          onChange={(e) => change(e.target.value)}
          required
          rows={5}
          placeholder={placeholder}
        />
      </div>
    </section>
  );
}

export function WeeklyReportForm(props: Props) {
  const [version, reset] = useState(0);
  return <Editor {...props} key={version} reload={() => reset((n) => n + 1)} />;
}

function Editor({
  weekStart,
  userId,
  submittedAt,
  initialResponses,
  draftBullets,
  reload,
}: Props & { reload: () => void }) {
  const { week } = useReportCalendar();
  const past = weekStart < week;
  const draftKey = "weeklyreport-draft-" + userId + "-" + weekStart;
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(submittedAt);
  const [status, mark] = useState<"idle" | "edited" | "failed" | "saved">("idle");
  const writing = useRef(false);
  const version = useRef(0);
  const {
    data: r,
    update: change,
    prompt,
    storageError,
  } = useReportDraft(draftKey, initialResponses, hydrateResponses, defaultResponses, () => {
    version.current++;
    mark("edited");
  });
  const submitWeekly = useMutation(api.reports.submitWeekly);
  if (prompt) return prompt;
  const conflict = !saving && submittedAt !== null && (revision === null || submittedAt > revision);
  const saved = status === "saved" && !conflict;

  function set<K extends keyof WeeklyReportResponses>(key: K, value: WeeklyReportResponses[K]) {
    change({ ...r, [key]: value });
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (writing.current || conflict || saved) return;
    if (!r.weekActivity.trim() || !r.nextWeekPlan.trim()) {
      document.getElementById(!r.weekActivity.trim() ? "week-reflection" : "week-ahead")?.focus();
      toast.error(!r.weekActivity.trim() ? "Add a reflection on the week." : "Add a plan for the following week.");
      return;
    }
    const current = version.current;
    writing.current = true;
    setSaving(true);
    try {
      const result = await submitWeekly({
        userId,
        weekStartDate: weekStart,
        responses: { ...initialResponses, ...r },
        expectedSubmittedAt: revision,
      });
      if (typeof result !== "string") setRevision(result.submittedAt);
      if (current === version.current) {
        clearDraft(draftKey, r);
        mark("saved");
      }
    } catch {
      mark("failed");
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  const people = r.peopleMetThisWeek;
  const problems = r.problemsToSolve;
  function person(index: number, values: Partial<PersonMet>) {
    set(
      "peopleMetThisWeek",
      people.map((p, i) => (i === index ? { ...p, ...values } : p)),
    );
  }
  function problem(index: number, values: Partial<Problem>) {
    set(
      "problemsToSolve",
      problems.map((p, i) => (i === index ? { ...p, ...values } : p)),
    );
  }
  const count = Number(!!r.weekActivity.trim()) + Number(!!r.nextWeekPlan.trim());
  return (
    <>
      {conflict && (
        <section className="saveReceipt" role="alert">
          <p>This review changed in another session. Saving your draft will replace the latest answers.</p>
          <details>
            <DisclosureTitle>Compare the latest review</DisclosureTitle>
            <SavedAnswers answers={initialResponses} />
          </details>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={reload}>
              Load latest review
            </Button>
            {["failed", "edited"].includes(status) && (
              <Button
                onClick={() => {
                  setRevision(submittedAt);
                  mark("edited");
                }}
              >
                Keep editing my version
              </Button>
            )}
          </div>
        </section>
      )}
      <Form onSubmit={save} className="reflection-editor journal-week">
        <div className="journal-settings">
          <span>{count === 2 ? "Both questions answered" : count + " of 2 required questions"}</span>
          <Meter value={count * 50} label="Weekly review" height={4} />
        </div>
        <ReportContext
          {...{ userId, weekly: true, start: weekStart, text: r.weekActivity }}
          disabled={saving}
          onChange={(v) => set("weekActivity", v)}
        />
        {!!draftBullets?.length && !initialResponses && (
          <Collapsible.Root className="journal-context">
            <Collapsible.Trigger type="button" className="journal-context-toggle">
              AI suggestions <ChevronDown size={16} />
            </Collapsible.Trigger>
            <Collapsible.Panel className="journal-sources">
              {draftBullets.map((bullet, i) => (
                <Pressable
                  key={i}
                  type="button"
                  className="journal-source"
                  disabled={r.weekActivity.includes(bullet)}
                  onClick={() => set("weekActivity", [r.weekActivity, bullet].filter(Boolean).join("\n"))}
                >
                  {bullet}
                  {r.weekActivity.includes(bullet) ? <Check /> : <Plus />}
                </Pressable>
              ))}
            </Collapsible.Panel>
          </Collapsible.Root>
        )}
        {storageError && <p role="alert">This browser couldn’t keep a draft. Save your review before leaving.</p>}
        <div className="journal-layout">
          <div className="journal-main">
            <Primary
              id="week-reflection"
              label={past ? "That week" : "This week"}
              icon={CalendarDays}
              title={past ? "What stood out that week?" : "What stands out from this week?"}
              value={r.weekActivity}
              change={(v) => set("weekActivity", v)}
              placeholder="Choose one decision. What did you learn from the result?"
            />
            <Primary
              id="week-ahead"
              label={past ? "Following week" : "Next week"}
              icon={Sunrise}
              title={past ? "What did you plan for the following week?" : "What will you work on next week?"}
              value={r.nextWeekPlan}
              change={(v) => set("nextWeekPlan", v)}
              placeholder={past ? "What was the first step?" : "Pick one priority. When will you start?"}
            />
          </div>
          <section className="journal-more" aria-label="Optional questions">
            <header>
              <h2>More reflections</h2>
              <small>Optional</small>
            </header>
            <Optional
              label="People"
              icon={Message}
              answered={people.some((p) => !!p.name?.trim())}
              prompt="Who did you meet?"
            >
              {people.map((p, i) => (
                <div className="journal-person" key={p.id}>
                  <div className="journal-inline">
                    <Input
                      aria-label={"Person " + (i + 1)}
                      placeholder="Name"
                      value={p.name}
                      onChange={(e) => person(i, { name: e.target.value })}
                    />
                    <Pressable
                      type="button"
                      className="rq-icon"
                      aria-label={"Remove person " + (i + 1)}
                      onClick={() =>
                        set(
                          "peopleMetThisWeek",
                          people.filter((_, index) => index !== i),
                        )
                      }
                    >
                      <Trash2 />
                    </Pressable>
                  </div>
                  <span>Connected to a goal?</span>
                  <Choice
                    label="Connected to a goal?"
                    value={p.goalRelated}
                    choose={(value) => person(i, { goalRelated: value })}
                  />
                  <Input
                    aria-label={"Notes about person " + (i + 1)}
                    placeholder="Notes"
                    value={p.notes}
                    onChange={(e) => person(i, { notes: e.target.value })}
                  />
                </div>
              ))}
              <Pressable
                type="button"
                className="rq-text-link"
                onClick={() =>
                  set("peopleMetThisWeek", [
                    ...people,
                    { id: makeId(), name: "", goalRelated: null, notes: "" },
                  ])
                }
              >
                <Plus />
                Add person
              </Pressable>
            </Optional>
            <Optional
              label="Goals"
              icon={Target}
              answered={r.weeklyGoals.some((g) => !!g?.trim?.())}
              prompt="What did you set out to accomplish?"
            >
              <ShortList
                rows={r.weeklyGoals}
                update={(v) => set("weeklyGoals", v)}
                name="Goal"
                action="Add goal"
              />
            </Optional>
            <Optional
              label="Energy"
              icon={HeartPulse}
              answered={!!r.emotionalDrain.trim()}
              prompt="What took the most energy?"
            >
              <Textarea
                aria-label="What took the most energy?"
                rows={3}
                value={r.emotionalDrain}
                onChange={(e) => set("emotionalDrain", e.target.value)}
              />
            </Optional>
            <Optional
              label="Open problems"
              icon={Puzzle}
              answered={problems.some((p) => !!p.title?.trim())}
              prompt="What still needs a solution?"
            >
              {problems.map((p, i) => (
                <div className="journal-person" key={p.id}>
                  <div className="journal-inline">
                    <Input
                      aria-label={"Problem " + (i + 1)}
                      placeholder="Problem"
                      value={p.title}
                      onChange={(e) => problem(i, { title: e.target.value })}
                    />
                    <Pressable
                      type="button"
                      className="rq-icon"
                      aria-label={"Remove problem " + (i + 1)}
                      onClick={() =>
                        set(
                          "problemsToSolve",
                          problems.filter((_, index) => index !== i),
                        )
                      }
                    >
                      <Trash2 />
                    </Pressable>
                  </div>
                  <Textarea
                    rows={2}
                    aria-label={"Ideas for problem " + (i + 1)}
                    placeholder="What could you try?"
                    value={p.solutions}
                    onChange={(e) => problem(i, { solutions: e.target.value })}
                  />
                </div>
              ))}
              <Pressable
                type="button"
                className="rq-text-link"
                onClick={() =>
                  set("problemsToSolve", [...problems, { id: makeId(), title: "", solutions: "" }])
                }
              >
                <Plus />
                Add problem
              </Pressable>
            </Optional>
            <Optional
              label="Resolved"
              icon={Check}
              answered={r.problemsSolvedThisWeek.some((p) => !!p?.trim?.())}
              prompt="What did you resolve?"
            >
              <ShortList
                rows={r.problemsSolvedThisWeek}
                update={(v) => set("problemsSolvedThisWeek", v)}
                name="Solved problem"
                action="Add solved problem"
              />
            </Optional>
            <Optional
              label="Practice"
              icon={Task}
              answered={r.didAffirmations !== null}
              prompt="Did you practice affirmations?"
            >
              <Choice
                label="Weekly affirmations"
                value={r.didAffirmations}
                choose={(v) => set("didAffirmations", v)}
              />
            </Optional>
          </section>
          <div className="journal-actions">
            {saving ? <WaitingForSave /> : <div className="journal-state" role="status">
              {saved
                ? "Review saved"
                : status === "failed"
                  ? "Check Calendar to confirm the save, or try again."
                  : conflict
                    ? "Review changes above"
                    : revision && status === "idle"
                      ? "Saved"
                      : status === "edited"
                        ? "Unsaved changes"
                        : ""}
            </div>}
            <Button type="submit" aria-busy={saving} disabled={saving || conflict || saved} data-saved={saved}>
              {saving ? (
                "Saving…"
              ) : saved ? (
                <>
                  <Check />
                  Saved
                </>
              ) : revision ? (
                "Update review"
              ) : (
                "Save review"
              )}
            </Button>
          </div>
        </div>
      </Form>
    </>
  );
}

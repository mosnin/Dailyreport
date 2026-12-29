"use client";

import { WaitingForSave } from "@/components/ui/save-feedback";
import { DisclosureTitle } from "@/components/ui/disclosure";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { Input, Form, Textarea } from "@/components/ui/fields";
import { Collapsible } from "@cloudflare/kumo/primitives/collapsible";
import { Segments } from "@/components/ui/segments";
import { Button, Pressable } from "@/components/ui/button";
import { useLayoutEffect, useState, useRef } from "react";
import { useMutation, useAction } from "@/lib/report-hooks";
import { useReportDraft, clearDraft, SavedAnswers } from "./ReportDraft";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { toast } from "@/components/ui/notifications";
import { hasReflection, rewards } from "@/lib/progress";
import { useToday } from "@/hooks/useReportCalendar";
import {
  type AppIcon, Plus, Trash2, CheckCircle, XCircle, Check, ArrowRight, ChevronDown,
  ChevronLeft, SlidersHorizontal, Note, Sunrise, Message, HeartPulse, Puzzle, Task,
  Target, CalendarToday, Lock,
} from "@/components/icons";
import { cn } from "@/lib/utils";
import { useWorkspaceDialog } from "@/hooks/useWorkspaceDialog";
import { Choice } from "./Choice";
import { ReportContext } from "./ReportContext";
import { ReportSettings } from "./ReportSettings";
import {
  customResponses,
  optionalLabels,
  defaultReport,
  readReportOptions,
  mergeQuestions,
  type ReportOptions,
  type CustomResponse,
} from "@/lib/reflection";

// ── Types ──────────────────────────────────────────────────────────────────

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

export type DailyReportResponses = {
  additionalQuestions: CustomResponse[];
  dayActivity: string;
  peopleMetToday: PersonMet[];
  dailyGoals: string[];
  emotionalDrain: string;
  problemsToSolve: Problem[];
  problemsSolvedToday: string[];
  didAffirmations: boolean | null;
  tomorrowPlan: string;
};

function makeId() {
  return Math.random().toString(36).slice(2);
}

function defaultResponses(): DailyReportResponses {
  return {
    additionalQuestions: [],
    dayActivity: "",
    peopleMetToday: [],
    dailyGoals: [],
    emotionalDrain: "",
    problemsToSolve: [],
    problemsSolvedToday: [],
    didAffirmations: null,
    tomorrowPlan: "",
  };
}

function hydrateResponses(raw: Record<string, unknown>): DailyReportResponses {
  const d = defaultResponses();
  d.additionalQuestions = customResponses(raw.additionalQuestions);
  if (typeof raw.dayActivity === "string") d.dayActivity = raw.dayActivity;
  if (Array.isArray(raw.peopleMetToday)) d.peopleMetToday = raw.peopleMetToday as PersonMet[];
  if (Array.isArray(raw.dailyGoals)) d.dailyGoals = raw.dailyGoals as string[];
  if (typeof raw.emotionalDrain === "string") d.emotionalDrain = raw.emotionalDrain;
  if (Array.isArray(raw.problemsToSolve)) d.problemsToSolve = raw.problemsToSolve as Problem[];
  if (Array.isArray(raw.problemsSolvedToday)) d.problemsSolvedToday = raw.problemsSolvedToday as string[];
  if (typeof raw.didAffirmations === "boolean" || raw.didAffirmations === null)
    d.didAffirmations = raw.didAffirmations as boolean | null;
  if (typeof raw.tomorrowPlan === "string") d.tomorrowPlan = raw.tomorrowPlan;
  return d;
}

function wordCount(text: string): number {
  return text.trim() === "" ? 0 : text.trim().split(/\s+/).length;
}

const topicNames: Record<string, string> = {
  "1": "Today", "7": "Tomorrow",
  ...Object.fromEntries(optionalLabels.map((text, i) => [String(i + 2), text])),
};
const topicIcons: Record<string, AppIcon> = {
  "1": CalendarToday, "2": Message, "3": HeartPulse, "4": Puzzle, "5": Task,
  "6": Target, "7": Sunrise,
};
const isEssential = ({ id }: { id: string }) => id === "1" || id === "7";
const isOptional = ({ id }: { id: string }) => /^[2-6]$/.test(id);

// ── Notebook textarea ──────────────────────────────────────────────────────

function NoteTextarea({
  value,
  onChange,
  placeholder,
  label,
  minHeight = 114,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
  minHeight?: number;
}) {
  return (
    <div className="journal-text">
      <Textarea
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{ minHeight }}
        className="w-full"
      />
    </div>
  );
}

// ── Goal Health types ──────────────────────────────────────────────────────

type GoalHealthResult = {
  touched: Array<{ goalTitle: string; evidence: string }>;
  dark: string[];
  encouragement: string;
};

// A saved report stays independent of optional coaching. Only request the
// review when opened and keep it scoped to that particular saved revision.
function SavedReflection({
  userId, date, reportText,
}: {
  userId: Id<"users">;
  date: string;
  reportText: string;
}) {
  const analyzeGoals = useAction(api.ai.analyzeGoalHealth);
  const callback = useAction(api.ai.generateSubmitCallback);
  const [review, setReview] = useState<{ goals?: GoalHealthResult; note?: string }>();
  const [loading, setLoading] = useState(false);

  async function load() {
    if (loading) return;
    setReview(undefined);
    setLoading(true);
    const [goals, message] = await Promise.allSettled([
      analyzeGoals({ userId, reportText }),
      callback({ userId, reportText, date }),
    ]);
    setReview({
      goals: goals.status === "fulfilled" ? goals.value : undefined,
      note: message.status === "fulfilled" ? message.value : undefined,
    });
    setLoading(false);
  }

  const goals = review?.goals;
  const empty = !review?.note && !goals?.touched.length && !goals?.dark.length && !goals?.encouragement;
  return (
    <details>
      <DisclosureTitle>Reflection and goals</DisclosureTitle>
      {!review && <div className="rq-review-choice mt-3">
        <p>OpenAI uses this reflection, active goals and excerpts from up to seven recent reports to look for progress toward your goals.</p>
        <Button type="button" onClick={load} disabled={loading}>{loading ? "Reviewing…" : "Review with AI"}</Button>
      </div>}
      <div aria-live="polite">
        {loading && <small className="sr-only">Checking goals…</small>}
        {review && empty && <p>Your report is saved. We couldn’t generate a review. <Pressable type="button" onClick={load}>Try again</Pressable></p>}
        {review?.note && <p>{review.note}</p>}
        {goals?.touched.map((g, i) => (
          <p key={i}>
            <b>{g.goalTitle}</b> · {g.evidence}
          </p>
        ))}
        {!!goals?.dark.length && <p>Other active goals · {goals.dark.join(", ")}</p>}
        {goals?.encouragement && <p>{goals.encouragement}</p>}
      </div>
    </details>
  );
}

const DRAFT_KEY_PREFIX = "dailyreport-draft-";

export function DailyReportForm({
  userId,
  initialResponses,
  submittedAt,
  onSuccess,
  date: dateProp,
  question,
}: {
  userId: Id<"users">;
  initialResponses?: Record<string, unknown>;
  submittedAt: number | null;
  onSuccess?: () => void;
  question?: string;
  date?: string;
}) {
  const today = useToday();
  const reportDate = dateProp ?? today;
  const draftKey = DRAFT_KEY_PREFIX + userId + "-" + reportDate;
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(submittedAt);
  const [editor, resetEditor] = useState(0);
  // Keep the user's draft mounted while an agent or a different browser saves.
  const changed = !saving && submittedAt !== null && (revision === null || submittedAt > revision);
  const [status, setStatus] = useState<"idle" | "saved" | "failed" | "edited">("idle");
  const [earned, setEarned] = useState(false);
  const [reviewText, setReviewText] = useState("");
  const version = useRef(0);
  const writing = useRef(false);
  const submitDaily = useMutation(api.reports.submitDaily);

  function dirty() {
    version.current++;
    setStatus("edited");
    setReviewText("");
  }

  async function save(r: DailyReportResponses, draft: DailyReportResponses) {
    if (writing.current || changed) return;
    writing.current = true;
    const request = ++version.current;
    setSaving(true);
    try {
      const result = await submitDaily({
        userId, date: reportDate, responses: { ...initialResponses, ...r }, expectedSubmittedAt: revision,
      });
      if (typeof result !== "string") setRevision(result.submittedAt);
    } catch {
      setStatus("failed");
      return;
    } finally {
      writing.current = false;
      setSaving(false);
    }
    if (request !== version.current) return;
    clearDraft(draftKey, draft);
    setEarned(!hasReflection(initialResponses) && revision === submittedAt && reportDate <= today);
    setStatus("saved");
    setReviewText("");
    onSuccess?.();
    if (onSuccess) return;
    const reportText = [
      r.dayActivity,
      r.tomorrowPlan,
      r.emotionalDrain,
      ...r.problemsSolvedToday,
      ...r.problemsToSolve.map((p) => p.title + " " + p.solutions),
      ...r.dailyGoals,
    ]
      .filter(Boolean)
      .join(" ");
    setReviewText(reportText.trim());
  }
  return (
    <>
      {changed && (
        <section className="saveReceipt mb-6" role="alert">
          <p>This report changed in another session. Saving your draft will replace the answers below.</p>
          <details className="my-3">
            <DisclosureTitle>Latest saved answers</DisclosureTitle>
            <SavedAnswers answers={initialResponses} />
          </details>
          <div className="flex flex-wrap items-center gap-4">
            <Pressable type="button" className="q-action" onClick={() => {
              version.current++;
              setRevision(submittedAt);
              setStatus("idle");
              resetEditor(i => i + 1);
            }}>Load latest report</Pressable>
            {(status === "edited" || status === "failed") && (
              <Pressable type="button" className="q-link" onClick={() => {
                setRevision(submittedAt);
                setStatus("edited");
              }}>Keep editing my version</Pressable>
            )}
          </div>
        </section>
      )}
      <ReportEditor
        key={editor}
        question={question}
        past={reportDate < today}
        reference={{userId,start:reportDate}}
        initialResponses={initialResponses}
        draftKey={draftKey}
        layoutKey={"reports-quest:questions:v1:" + userId}
        saving={saving}
        changed={changed}
        save={save}
        onDirty={dirty}
        dirty={status === "edited" || status === "failed"}
        saved={status === "saved"}
        earned={earned}
      />
      {status === "failed" && !changed && (
        <p role="alert" className="mt-4 text-sm text-neutral-300">
          We couldn’t confirm the save. Your answers are still here. Check Calendar or try again.
        </p>
      )}
      {status === "saved" && !changed && (
        <section className="saveReceipt">
          <div className="rq-section-head">
            <p role="status">Report saved · {format(parseISO(reportDate), "MMM d, yyyy")}{earned && <strong className="ml-2 text-primary">+{rewards.report} XP</strong>}</p>
            <Link className="rq-text-link" href="/progress">View progress<ArrowRight /></Link>
          </div>
          {reviewText && (
            <SavedReflection key={revision} userId={userId} date={reportDate} reportText={reviewText} />
          )}
        </section>
      )}
    </>
  );
}
function focusQuestion(root: HTMLDivElement | null) {
  if (!root) return;
  if (root.getBoundingClientRect().top < 60) root.scrollIntoView({ block: "start" });
  root.querySelector<HTMLElement>("[data-active='true']")?.focus({ preventScroll: true });
}

export function ReportEditor({
  past = false,
  question,
  reference,
  onDirty,
  saved = false,
  earned = false,
  dirty = false,
  initialResponses,
  draftKey,
  layoutKey,
  saving,
  changed = false,
  save,
  preview = false,
}: {
  initialResponses?: Record<string, unknown>;
  question?: string;
  past?: boolean;
  reference?: { userId:Id<"users">; start:string };
  draftKey?: string;
  layoutKey?: string;
  saving?: boolean;
  changed?: boolean;
  save: (r: DailyReportResponses, draft: DailyReportResponses) => void;
  onDirty?: () => void;
  saved?: boolean;
  earned?: boolean;
  dirty?: boolean;
  preview?: boolean;
}) {
  const top = useRef<HTMLDivElement>(null);
  const [options, configure] = useState<ReportOptions>(() => {
    try {
      if (layoutKey) return readReportOptions(JSON.parse(localStorage.getItem(layoutKey) ?? "null"));
    } catch {}
    return defaultReport;
  });
  const [customize, open] = useWorkspaceDialog("#questions", !preview);
  const [active, choose] = useState(question ?? "1");
  const [expanded, expand] = useState<Record<string, boolean>>(() => question ? { [question]:true } : {});
  const [volatile, warn] = useState(false);
  function update(next: ReportOptions) {
    configure(next);
    if (layoutKey)
      try {
        localStorage.setItem(layoutKey, JSON.stringify(next));
        warn(false);
      } catch {
        warn(true);
      }
    open(false);
  }
  // Move focus in the commit that reveals a question. An animation frame
  // can run after the writer has already placed the cursor in the textarea.
  const moving = useRef(false);
  useLayoutEffect(() => {
    if (moving.current) focusQuestion(top.current);
    moving.current = false;
  }, [active]);
  function move(id: string) {
    if (id === active) return focusQuestion(top.current);
    moving.current = true;
    choose(id);
  }
  const {
    data: r,
    update: change,
    prompt,
    storageError,
  } = useReportDraft(draftKey, initialResponses, hydrateResponses, defaultResponses, onDirty);
  const needsRestore = Boolean(prompt);
  useLayoutEffect(() => {
    if (!question || needsRestore || !/^[1-7]$/.test(question)) return;
    const selected = top.current?.querySelector<HTMLElement>('[data-report-id="' + question + '"]');
    const field = selected?.querySelector<HTMLElement>("textarea, input, button");
    selected?.scrollIntoView({block:"center"});
    field?.focus({preventScroll:true});
  }, [question,needsRestore]);
  if (prompt) return prompt;

  function set<K extends keyof DailyReportResponses>(key: K, value: DailyReportResponses[K]) {
    change({ ...r, [key]: value });
  }

  // ── Field helpers ─────────────────────────────────────────────────────────

  function addPerson() {
    set("peopleMetToday", [...r.peopleMetToday, { id: makeId(), name: "", goalRelated: null, notes: "" }]);
  }
  function updatePerson(id: string, patch: Partial<PersonMet>) {
    set(
      "peopleMetToday",
      r.peopleMetToday.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    );
  }
  function removePerson(id: string) {
    set(
      "peopleMetToday",
      r.peopleMetToday.filter((p) => p.id !== id),
    );
  }
  function addGoal() {
    set("dailyGoals", [...r.dailyGoals, ""]);
  }
  function updateGoal(i: number, val: string) {
    set(
      "dailyGoals",
      r.dailyGoals.map((g, idx) => (idx === i ? val : g)),
    );
  }
  function removeGoal(i: number) {
    set(
      "dailyGoals",
      r.dailyGoals.filter((_, idx) => idx !== i),
    );
  }
  function addProblem() {
    set("problemsToSolve", [...r.problemsToSolve, { id: makeId(), title: "", solutions: "" }]);
  }
  function updateProblem(id: string, patch: Partial<Problem>) {
    set(
      "problemsToSolve",
      r.problemsToSolve.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    );
  }
  function removeProblem(id: string) {
    set(
      "problemsToSolve",
      r.problemsToSolve.filter((p) => p.id !== id),
    );
  }
  function addSolvedProblem() {
    set("problemsSolvedToday", [...r.problemsSolvedToday, ""]);
  }
  function updateSolvedProblem(i: number, val: string) {
    set(
      "problemsSolvedToday",
      r.problemsSolvedToday.map((p, idx) => (idx === i ? val : p)),
    );
  }
  function removeSolvedProblem(i: number) {
    set(
      "problemsSolvedToday",
      r.problemsSolvedToday.filter((_, idx) => idx !== i),
    );
  }

  const dayPrompt = past ? "How did you spend the day?" : "How did you spend today?";
  const planPrompt = past ? "What did you plan for the next day?" : "What will you do tomorrow?";
  const topics: Record<string, string> = past ? { ...topicNames, "1": "That day", "7": "Next day" } : topicNames;
  const extra = mergeQuestions(options.questions, r.additionalQuestions);
  const sections = [
    {
      id: "1",
      title: dayPrompt,
      filled: !!r.dayActivity.trim(),
      content: (
        <>
          <div>
            <NoteTextarea
              value={r.dayActivity}
              onChange={(v) => set("dayActivity", v)}
              label={dayPrompt}
              placeholder="Start with a moment that mattered. What changed?"
            />
            {wordCount(r.dayActivity) > 0 && (
              <p className="journal-count">
                {wordCount(r.dayActivity)} {wordCount(r.dayActivity) === 1 ? "word" : "words"}
              </p>
            )}
          </div>
        </>
      ),
    },
    {
      id: "2",
      title: "Who did you talk to, and which goals did you work on?",
      filled:
        r.peopleMetToday.some((p) => p.name?.trim() || p.notes?.trim()) || r.dailyGoals.some((g) => g.trim()),
      content: (
        <>
          <div className="space-y-6">
            {/* People */}
            <div className="space-y-3">
              {r.peopleMetToday.length > 0 && (
                <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/50">
                  People
                </p>
              )}
              {r.peopleMetToday.map((person) => (
                <div key={person.id} className="space-y-2 pb-3">
                  <div className="flex items-center gap-2">
                    <Input
                      value={person.name}
                      onChange={(e) => updatePerson(person.id, { name: e.target.value })}
                      aria-label="Person’s name" placeholder="Name"
                      className="flex-1 text-sm bg-transparent border-0 border-b border-border/40 focus:border-foreground/50 focus:outline-none pb-1 transition-colors"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <Pressable
                        type="button"
                        aria-label="Remove person" onClick={() => removePerson(person.id)}
                        className="text-muted-foreground/30 hover:text-muted-foreground transition-colors p-0.5"
                      >
                        <Trash2 className="w-3 h-3" />
                      </Pressable>
                    </div>
                  </div>
                  <p>Connected to a goal?</p>
                  <Choice label="Connected to a goal?" value={person.goalRelated}
                    choose={value=>updatePerson(person.id,{goalRelated:value})}/>
                  {person.notes !== undefined && (
                    <Input
                      value={person.notes}
                      onChange={(e) => updatePerson(person.id, { notes: e.target.value })}
                      aria-label="Notes about this person" placeholder="Notes (optional)"
                      className="w-full text-xs bg-transparent border-0 border-b border-border/30 focus:border-foreground/40 focus:outline-none pb-1 text-muted-foreground placeholder:text-muted-foreground/30 transition-colors"
                    />
                  )}
                </div>
              ))}
              <Pressable
                type="button"
                onClick={addPerson}
                className="flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add person
              </Pressable>
            </div>

            {/* Goals for context */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/50">
                Goals
              </p>
              {r.dailyGoals.map((goal, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-muted-foreground/30 text-xs tabular-nums shrink-0">{i + 1}.</span>
                  <Input
                    value={goal}
                    onChange={(e) => updateGoal(i, e.target.value)}
                    placeholder={`Goal ${i + 1}`}
                    className="flex-1 text-sm bg-transparent border-0 border-b border-border/40 focus:border-foreground/50 focus:outline-none pb-1 transition-colors"
                  />
                  <Pressable
                    type="button"
                    aria-label="Remove goal" onClick={() => removeGoal(i)}
                    className="text-muted-foreground/30 hover:text-muted-foreground transition-colors p-0.5 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </Pressable>
                </div>
              ))}
              <Pressable
                type="button"
                onClick={addGoal}
                className="flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add goal
              </Pressable>
            </div>
          </div>
        </>
      ),
    },
    {
      id: "3",
      title: "What gave you energy or left you drained?",
      filled: !!r.emotionalDrain.trim(),
      content: (
        <>
          <NoteTextarea
            value={r.emotionalDrain}
            onChange={(v) => set("emotionalDrain", v)}
            label="What gave you energy or left you drained?"
            placeholder="Think of a time you noticed your mood shift."
            minHeight={100}
          />
        </>
      ),
    },
    {
      id: "4",
      title: "What still needs solving?",
      filled: r.problemsToSolve.some((p) => p.title?.trim() || p.solutions?.trim()),
      content: (
        <>
          <div className="space-y-4">
            {r.problemsToSolve.map((problem, i) => (
              <div key={problem.id} className="space-y-2 pb-4">
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground/30 text-xs tabular-nums shrink-0">{i + 1}.</span>
                  <Input
                    value={problem.title}
                    onChange={(e) => updateProblem(problem.id, { title: e.target.value })}
                    aria-label={`Problem ${i + 1}`}
                    placeholder="Problem"
                    className="flex-1 text-sm font-medium bg-transparent border-0 border-b border-border/40 focus:border-foreground/50 focus:outline-none pb-1 transition-colors"
                  />
                  <Pressable
                    type="button"
                    aria-label="Remove problem" onClick={() => removeProblem(problem.id)}
                    className="text-muted-foreground/30 hover:text-muted-foreground transition-colors p-0.5 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </Pressable>
                </div>
                <NoteTextarea
                  value={problem.solutions}
                  onChange={(v) => updateProblem(problem.id, { solutions: v })}
                  label={`Possible solution ${i + 1}`}
                  placeholder="What could you try?"
                  minHeight={72}
                />
              </div>
            ))}
            <Pressable
              type="button"
              onClick={addProblem}
              className="flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add problem
            </Pressable>
          </div>
        </>
      ),
    },
    {
      id: "5",
      title: past ? "What did you solve?" : "What did you solve today?",
      filled: r.problemsSolvedToday.some((p) => p.trim()),
      content: (
        <>
          <div className="space-y-2">
            {r.problemsSolvedToday.map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <CheckCircle className="w-3.5 h-3.5 text-primary/60 shrink-0" />
                <Input
                  value={item}
                  onChange={(e) => updateSolvedProblem(i, e.target.value)}
                  placeholder={`Problem solved`}
                  className="flex-1 text-sm bg-transparent border-0 border-b border-border/40 focus:border-foreground/50 focus:outline-none pb-1 transition-colors"
                />
                <Pressable
                  type="button"
                  aria-label="Remove solved problem" onClick={() => removeSolvedProblem(i)}
                  className="text-muted-foreground/30 hover:text-muted-foreground transition-colors p-0.5 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </Pressable>
              </div>
            ))}
            <Pressable
              type="button"
              onClick={addSolvedProblem}
              className="flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors mt-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Add solved problem
            </Pressable>
          </div>
        </>
      ),
    },
    {
      id: "6",
      title: "Did you practice affirmations?",
      filled: r.didAffirmations !== null,
      content: (
        <>
          <div className="flex gap-3">
            <Pressable
              type="button"
              aria-pressed={r.didAffirmations === true}
              onClick={() => set("didAffirmations", r.didAffirmations === true ? null : true)}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3.5 rounded-2xl border text-sm font-medium transition-all",
                r.didAffirmations === true
                  ? "border-primary/50 bg-primary/8 text-primary dark:text-primary"
                  : "border-border/50 text-muted-foreground/60 hover:border-primary/40 hover:text-primary",
              )}
            >
              <CheckCircle className="w-4 h-4" />
              Yes
            </Pressable>
            <Pressable
              type="button"
              aria-pressed={r.didAffirmations === false}
              onClick={() => set("didAffirmations", r.didAffirmations === false ? null : false)}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3.5 rounded-2xl border text-sm font-medium transition-all",
                r.didAffirmations === false
                  ? "border-primary/50 bg-neutral-300/8 text-neutral-300 dark:text-neutral-300"
                  : "border-border/50 text-muted-foreground/60 hover:border-primary/40 hover:text-neutral-300",
              )}
            >
              <XCircle className="w-4 h-4" />
              No
            </Pressable>
          </div>
        </>
      ),
    },
    ...extra.map((q) => ({
      id: q.id,
      title: q.title,
      filled: !!q.answer.trim(),
      content: (
        <NoteTextarea
          value={q.answer}
          onChange={(answer) =>
            set(
              "additionalQuestions",
              extra.map((it) => (it.id === q.id ? { ...it, answer } : it)),
            )
          }
          label={q.title}
          placeholder="Your answer"
          minHeight={84}
        />
      ),
    })),
    {
      id: "7",
      title: planPrompt,
      filled: !!r.tomorrowPlan.trim(),
      content: (
        <>
          <div>
            <NoteTextarea
              value={r.tomorrowPlan}
              onChange={(v) => set("tomorrowPlan", v)}
              label={planPrompt}
              placeholder="Name the first step and when to take it."
            />
            {wordCount(r.tomorrowPlan) > 0 && (
              <p className="journal-count">
                {wordCount(r.tomorrowPlan)} {wordCount(r.tomorrowPlan) === 1 ? "word" : "words"}
              </p>
            )}
          </div>
        </>
      ),
    },
  ].filter((item) => item.id === question || !options.hidden.includes(Number(item.id)) || item.filled);
  const index = Math.max(
    0,
    sections.findIndex((item) => item.id === active),
  );
  const primary = sections.filter(s => !isOptional(s));
  const optional = sections.filter(isOptional);
  const count = sections.filter((s) => s.filled).length;
  const last = index === sections.length - 1;
  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || customize) return;
    if (options.focus && !last) {
      move(sections[index + 1].id);
      return;
    }
    if (changed || saved) return;
    const missing = !r.dayActivity.trim() ? "1" : !r.tomorrowPlan.trim() ? "7" : "";
    if (missing) {
      toast.error(missing === "1" ? "Add a note about your day." : past ? "Add the plan for the next day." : "Add tomorrow’s plan.");
      if (options.focus) move(missing);
      else top.current?.querySelector<HTMLElement>('[data-report-id="' + missing + '"] textarea')?.focus();
      return;
    }
    save({ ...r, additionalQuestions: extra.filter((q) => q.answer.trim()) }, r);
  }
  return (
    <>
      <Form onSubmit={onSubmit} className="reflection-editor">
        <div ref={top} className="scroll-mt-20">
          <div className="journal-settings">
            <Segments label="Writing mode" value={options.focus ? "focus" : "full"}
              options={[{ value: "full", label: "Full report" }, { value: "focus", label: "One at a time" }]}
              onChange={next => update({ ...options, focus: next === "focus" })} />
            <Pressable type="button" className="rq-text-link" aria-label="Customize questions"
              onClick={() => open(true)}><SlidersHorizontal size={16} /><span>Customize<span> questions</span></span>
            </Pressable>
          </div>
          {reference && !preview && <ReportContext {...reference} text={r.dayActivity} disabled={saving}
            onChange={value=>set("dayActivity",value)} />}
          {volatile && <p role="alert" className="journal-warning">This browser couldn’t save your question settings. They’ll reset on reload.</p>}
          {storageError && <p role="alert" className="journal-warning">This browser couldn’t keep a draft. Save your report before leaving.</p>}
          {options.focus && (
            <div className="journal-jump">
              <div>
                <span>Question {index + 1} of {sections.length}</span>
                <span>{count} answered</span>
              </div>
              <div role="group" aria-label="Choose a question">
                {sections.map((section, i) => (
                  <Pressable key={section.id} type="button" aria-current={i === index ? "step" : undefined}
                    onClick={() => move(section.id)} title={section.title}
                    aria-label={"Go to " + section.title + (section.filled ? " (answered)" : "")}>
                    {section.filled ? <Check size={15} /> : i + 1}
                  </Pressable>
                ))}
              </div>
            </div>
          )}
          <div className={cn("journal-layout", (options.focus || !optional.length) && "journal-focused")}>
            <div className="journal-main">
              {(options.focus ? [sections[index]] : primary).map(s => {
                const Icon = topicIcons[s.id] ?? Note;
                const required = isEssential(s);
                return (
                  <section key={s.id} data-active={options.focus} tabIndex={-1} data-report-id={s.id}
                    aria-label={s.title} className="journal-prompt">
                    <div className="journal-prompt-heading">
                      <span><Icon size={16} />{topics[s.id] ?? "Personal question"}</span>
                      {s.filled ? <span role="img" aria-label="Answered"><Check size={16} /></span> : required ? <small>Required</small> : null}
                    </div>
                    <h2>{s.title}</h2>
                    {s.content}
                  </section>
                );
              })}
            </div>
            {!options.focus && optional.length > 0 && (
              <section className="journal-more" aria-label="Optional questions">
                <header><h2>More reflections</h2><small>Optional</small></header>
                {optional.map(s => {
                  const Icon = topicIcons[s.id] ?? Note;
                  return (
                    <Collapsible.Root key={s.id} data-report-id={s.id} className="journal-disclosure"
                      open={expanded[s.id] ?? s.filled}
                      onOpenChange={next => expand(current => ({ ...current, [s.id]: next }))}>
                      <Collapsible.Trigger type="button" aria-label={topics[s.id]} aria-description={s.filled ? "Answered" : undefined}>
                        <Icon size={17} />{topics[s.id]}
                        {s.filled && <span role="img" aria-label="Answered"><Check size={15} /></span>}
                        <ChevronDown size={15} />
                      </Collapsible.Trigger>
                      <Collapsible.Panel className="journal-extra">
                        <p>{s.title}</p>
                        {s.content}
                      </Collapsible.Panel>
                    </Collapsible.Root>
                  );
                })}
              </section>
            )}
            <div className="journal-actions">
              {saving ? <WaitingForSave /> : options.focus && index > 0 ? (
                <Pressable type="button" className="q-layout" onClick={() => move(sections[index - 1].id)}>
                  <ChevronLeft size={14} />Previous
                </Pressable>
              ) : (
                <div className="journal-state">
                  {!preview && !storageError && !saved && (dirty || (!initialResponses && count > 0))
                    ? <span><Lock size={14} />{initialResponses ? "Edits in this tab" : "Draft in this browser"}</span>
                    : <span>{count} of {sections.length} answered</span>}
                </div>
              )}
              <Button type="submit" aria-busy={saving} disabled={saving || ((saved || changed) && (!options.focus || last))} data-saved={saved && !changed && (!options.focus || last)}>
                {options.focus && !last
                  ? <>Next <ArrowRight size={15} /></>
                  : changed
                    ? "Review changes above"
                    : saving
                      ? "Saving…"
                      : preview
                        ? "Preview report"
                        : saved
                          ? <><Check size={15} />Saved{earned ? " · +" + rewards.report + " XP" : ""}</>
                          : initialResponses
                            ? "Update report"
                            : "Save report"}
              </Button>
            </div>
          </div>
        </div>
      </Form>
      {customize && (
        <ReportSettings value={options} update={update} close={() => open(false)} preview={preview} />
      )}
    </>
  );
}

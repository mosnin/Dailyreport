"use client";

import { useState, useRef } from "react";
import { useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";
import { todayString } from "@/lib/utils";
import { Plus, Trash2, CheckCircle, XCircle, ArrowRight, Target, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "motion/react";
import { useWorkspaceDialog } from "@/hooks/useWorkspaceDialog";
import { ReportSettings } from "./ReportSettings";
import {
  customResponses,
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

// ── Journal section header ─────────────────────────────────────────────────

function JournalSection({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      className="space-y-5 py-8 border-t border-border/30 first:border-t-0 first:pt-0"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
    >
      <div>
        <span className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground/35 uppercase">
          {String(number).padStart(2, "0")}
        </span>
        <p className="font-heading text-[1.15rem] font-medium leading-snug text-foreground mt-1.5">{title}</p>
      </div>
      {children}
    </motion.div>
  );
}

// ── Notebook textarea ──────────────────────────────────────────────────────

function NoteTextarea({
  value,
  onChange,
  placeholder,
  minHeight = 120,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  minHeight?: number;
}) {
  return (
    <div className="relative writing-lines rounded-sm overflow-hidden">
      <textarea
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{ minHeight }}
        className="w-full bg-transparent border-0 border-b border-border/35 focus:border-primary/50 focus:outline-none resize-none text-[15px] leading-[1.9] text-foreground placeholder:text-muted-foreground/30 pb-2 transition-colors duration-200 relative z-10"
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

// ── Goal Health Panel ──────────────────────────────────────────────────────

function GoalHealthPanel({
  result,
  loading,
  onContinue,
}: {
  result: GoalHealthResult | null;
  loading: boolean;
  onContinue: () => void;
}) {
  return (
    <motion.div
      key="goal-health"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="min-h-[420px] flex flex-col gap-8"
    >
      {/* Saved header */}
      <div className="flex items-center gap-2.5">
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.15, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          <CheckCircle className="w-5 h-5 text-emerald-500" />
        </motion.div>
        <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">Report saved</span>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-4">
          <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/40 mb-4">
            Analyzing your goals…
          </div>
          {[1, 2, 3].map((i) => (
            <motion.div
              key={i}
              className="h-10 rounded-xl bg-muted/40"
              animate={{ opacity: [0.4, 0.7, 0.4] }}
              transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.15 }}
            />
          ))}
        </div>
      )}

      {/* Results */}
      {!loading && result && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35, delay: 0.1 }}
          className="space-y-7"
        >
          {/* Goals touched */}
          {result.touched.length > 0 && (
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/45">
                Worked on today
              </p>
              <div className="space-y-2">
                {result.touched.map((item, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 * i, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className="flex items-start gap-3 py-2.5 px-3.5 rounded-xl bg-emerald-500/7 border border-emerald-500/15"
                  >
                    <Target className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-foreground leading-snug">{item.goalTitle}</p>
                      {item.evidence && (
                        <p className="text-[11px] text-muted-foreground/60 mt-0.5 leading-snug">
                          {item.evidence}
                        </p>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Goals going dark */}
          {result.dark.length > 0 && (
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/45">
                Going quiet
              </p>
              <div className="space-y-2">
                {result.dark.map((goalTitle, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 * i + 0.1, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className="flex items-center gap-3 py-2.5 px-3.5 rounded-xl bg-amber-500/7 border border-amber-500/15"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <p className="text-[13px] font-medium text-foreground leading-snug">{goalTitle}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* No goals matched at all */}
          {result.touched.length === 0 && result.dark.length === 0 && (
            <p className="text-sm text-muted-foreground/60">
              No active goals were matched in today&apos;s report.
            </p>
          )}

          {/* Encouragement */}
          {result.encouragement && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3, duration: 0.5 }}
              className="text-[15px] italic text-muted-foreground leading-relaxed border-l-2 border-primary/20 pl-4"
            >
              {result.encouragement}
            </motion.p>
          )}
        </motion.div>
      )}

      {/* Continue button */}
      {!loading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: loading ? 0 : 0.5, duration: 0.4 }}
          className="mt-auto pt-2"
        >
          <motion.button
            type="button"
            onClick={onContinue}
            whileTap={{ scale: 0.98 }}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-foreground text-background font-heading text-[15px] font-medium hover:bg-foreground/90 transition-colors"
          >
            Continue
            <ArrowRight className="w-4 h-4" />
          </motion.button>
        </motion.div>
      )}
    </motion.div>
  );
}

// ── Main form ──────────────────────────────────────────────────────────────

const DRAFT_KEY_PREFIX = "dailyreport-draft-";

export function DailyReportForm({
  userId,
  initialResponses,
  onSuccess,
  date: dateProp,
}: {
  userId: Id<"users">;
  initialResponses?: Record<string, unknown>;
  onSuccess?: () => void;
  date?: string;
}) {
  const draftKey = DRAFT_KEY_PREFIX + userId + "-" + (dateProp ?? todayString());
  const [saving, setSaving] = useState(false);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [goalHealth, setGoalHealth] = useState<GoalHealthResult | null>(null);
  const submitDaily = useMutation(api.reports.submitDaily);
  const analyzeGoalHealthAction = useAction(api.ai.analyzeGoalHealth);

  async function save(r: DailyReportResponses) {
    setSaving(true);
    try {
      await submitDaily({
        userId,
        date: dateProp ?? todayString(),
        responses: { ...initialResponses, ...r },
      });
      try {
        localStorage.removeItem(draftKey);
      } catch {}
      // Show goal health panel
      setLoadingHealth(true);
      const reportText = [
        r.dayActivity,
        r.tomorrowPlan,
        r.emotionalDrain,
        ...r.problemsSolvedToday,
        ...r.problemsToSolve.map((p) => `${p.title} ${p.solutions}`),
        ...r.dailyGoals,
      ].join(" ");
      analyzeGoalHealthAction({ userId, reportText })
        .then((result) => {
          setGoalHealth(result);
          setLoadingHealth(false);
        })
        .catch(() => {
          setLoadingHealth(false);
          onSuccess?.();
        });
    } catch {
      toast.error("Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  // Show goal health panel while loading or after result arrives
  if (loadingHealth || goalHealth) {
    return (
      <AnimatePresence mode="wait">
        <GoalHealthPanel result={goalHealth} loading={loadingHealth} onContinue={() => onSuccess?.()} />
      </AnimatePresence>
    );
  }

  return (
    <ReportEditor
      initialResponses={initialResponses}
      draftKey={draftKey}
      layoutKey={"reports-quest:questions:v1:" + userId}
      saving={saving}
      save={save}
    />
  );
}

export function ReportEditor({
  initialResponses,
  draftKey,
  layoutKey,
  saving,
  save,
  preview = false,
}: {
  initialResponses?: Record<string, unknown>;
  draftKey?: string;
  layoutKey?: string;
  saving?: boolean;
  save: (r: DailyReportResponses) => void;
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
  const [active, choose] = useState("1");
  const [volatile, warn] = useState(false);
  function update(next: ReportOptions) {
    configure(next);
    if (layoutKey)
      try {
        localStorage.setItem(layoutKey, JSON.stringify(next));
      } catch {
        warn(true);
      }
    open(false);
  }
  function move(id: string) {
    choose(id);
    requestAnimationFrame(() => {
      if ((top.current?.getBoundingClientRect().top ?? 0) < 60)
        top.current?.scrollIntoView({ block: "start" });
      top.current?.querySelector<HTMLElement>("[data-active='true']")?.focus({ preventScroll: true });
    });
  }
  const isFreshForm = !initialResponses;

  const [r, setR] = useState<DailyReportResponses>(() => {
    if (initialResponses) return hydrateResponses(initialResponses);
    if (!draftKey) return defaultResponses();
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) return hydrateResponses(JSON.parse(saved));
    } catch {}
    return defaultResponses();
  });

  function set<K extends keyof DailyReportResponses>(key: K, value: DailyReportResponses[K]) {
    const next = { ...r, [key]: value };
    setR(next);
    if (!isFreshForm || !draftKey) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify(next));
    } catch {
      warn(true);
    }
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

  const extra = mergeQuestions(options.questions, r.additionalQuestions);
  const sections = [
    {
      id: "1",
      title: "How did you spend today?",
      filled: !!r.dayActivity.trim(),
      content: (
        <>
          <div>
            <NoteTextarea
              value={r.dayActivity}
              onChange={(v) => set("dayActivity", v)}
              placeholder="Walk through your day…"
            />
            {wordCount(r.dayActivity) > 0 && (
              <p className="text-[11px] text-muted-foreground/40 mt-1.5 text-right tabular-nums">
                {wordCount(r.dayActivity)} words
              </p>
            )}
          </div>
        </>
      ),
    },
    {
      id: "2",
      title: "Who did you speak with? How did it relate to your goals?",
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
                    <input
                      value={person.name}
                      onChange={(e) => updatePerson(person.id, { name: e.target.value })}
                      placeholder="Name"
                      className="flex-1 text-sm bg-transparent border-0 border-b border-border/40 focus:border-foreground/50 focus:outline-none pb-1 transition-colors"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updatePerson(person.id, { goalRelated: true })}
                        className={cn(
                          "text-[11px] px-2 py-0.5 rounded-full border transition-colors",
                          person.goalRelated === true
                            ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                            : "border-border/50 text-muted-foreground/50 hover:border-emerald-400/50",
                        )}
                      >
                        goal
                      </button>
                      <button
                        type="button"
                        onClick={() => removePerson(person.id)}
                        className="text-muted-foreground/30 hover:text-muted-foreground transition-colors p-0.5"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  {person.notes !== undefined && (
                    <input
                      value={person.notes}
                      onChange={(e) => updatePerson(person.id, { notes: e.target.value })}
                      placeholder="Notes (optional)"
                      className="w-full text-xs bg-transparent border-0 border-b border-border/30 focus:border-foreground/40 focus:outline-none pb-1 text-muted-foreground placeholder:text-muted-foreground/30 transition-colors"
                    />
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={addPerson}
                className="flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add person
              </button>
            </div>

            {/* Goals for context */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground/50">
                Your goals (for reference)
              </p>
              {r.dailyGoals.map((goal, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-muted-foreground/30 text-xs tabular-nums shrink-0">{i + 1}.</span>
                  <input
                    value={goal}
                    onChange={(e) => updateGoal(i, e.target.value)}
                    placeholder={`Goal ${i + 1}`}
                    className="flex-1 text-sm bg-transparent border-0 border-b border-border/40 focus:border-foreground/50 focus:outline-none pb-1 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => removeGoal(i)}
                    className="text-muted-foreground/30 hover:text-muted-foreground transition-colors p-0.5 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addGoal}
                className="flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add goal
              </button>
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
            placeholder="What drained you, what energised you, how do you feel…"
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
                  <input
                    value={problem.title}
                    onChange={(e) => updateProblem(problem.id, { title: e.target.value })}
                    placeholder="Problem"
                    className="flex-1 text-sm font-medium bg-transparent border-0 border-b border-border/40 focus:border-foreground/50 focus:outline-none pb-1 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => removeProblem(problem.id)}
                    className="text-muted-foreground/30 hover:text-muted-foreground transition-colors p-0.5 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <NoteTextarea
                  value={problem.solutions}
                  onChange={(v) => updateProblem(problem.id, { solutions: v })}
                  placeholder="How might you solve this…"
                  minHeight={72}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={addProblem}
              className="flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add problem
            </button>
          </div>
        </>
      ),
    },
    {
      id: "5",
      title: "What did you solve today?",
      filled: r.problemsSolvedToday.some((p) => p.trim()),
      content: (
        <>
          <div className="space-y-2">
            {r.problemsSolvedToday.map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-500/60 shrink-0" />
                <input
                  value={item}
                  onChange={(e) => updateSolvedProblem(i, e.target.value)}
                  placeholder={`Problem solved`}
                  className="flex-1 text-sm bg-transparent border-0 border-b border-border/40 focus:border-foreground/50 focus:outline-none pb-1 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => removeSolvedProblem(i)}
                  className="text-muted-foreground/30 hover:text-muted-foreground transition-colors p-0.5 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={addSolvedProblem}
              className="flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors mt-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Add solved problem
            </button>
          </div>
        </>
      ),
    },
    {
      id: "6",
      title: "Did you do your affirmations and visualization?",
      filled: r.didAffirmations !== null,
      content: (
        <>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => set("didAffirmations", true)}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3.5 rounded-2xl border text-sm font-medium transition-all",
                r.didAffirmations === true
                  ? "border-emerald-500/50 bg-emerald-500/8 text-emerald-600 dark:text-emerald-400"
                  : "border-border/50 text-muted-foreground/60 hover:border-emerald-400/40 hover:text-emerald-600",
              )}
            >
              <CheckCircle className="w-4 h-4" />
              Yes
            </button>
            <button
              type="button"
              onClick={() => set("didAffirmations", false)}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3.5 rounded-2xl border text-sm font-medium transition-all",
                r.didAffirmations === false
                  ? "border-rose-500/50 bg-rose-500/8 text-rose-600 dark:text-rose-400"
                  : "border-border/50 text-muted-foreground/60 hover:border-rose-400/40 hover:text-rose-500",
              )}
            >
              <XCircle className="w-4 h-4" />
              No
            </button>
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
          placeholder="Your reflection"
          minHeight={84}
        />
      ),
    })),
    {
      id: "7",
      title: "What will you do tomorrow?",
      filled: !!r.tomorrowPlan.trim(),
      content: (
        <>
          <div>
            <NoteTextarea
              value={r.tomorrowPlan}
              onChange={(v) => set("tomorrowPlan", v)}
              placeholder="Tomorrow's plan, anticipated problems and challenges…"
            />
            {wordCount(r.tomorrowPlan) > 0 && (
              <p className="text-[11px] text-muted-foreground/40 mt-1.5 text-right tabular-nums">
                {wordCount(r.tomorrowPlan)} words
              </p>
            )}
          </div>
        </>
      ),
    },
  ].filter((item) => !options.hidden.includes(Number(item.id)) || item.filled);
  const index = Math.max(
    0,
    sections.findIndex((item) => item.id === active),
  );
  const count = sections.filter((s) => s.filled).length;
  const last = index === sections.length - 1;
  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || customize) return;
    if (options.focus && !last) {
      move(sections[index + 1].id);
      return;
    }
    const missing = !r.dayActivity.trim() ? "1" : !r.tomorrowPlan.trim() ? "7" : "";
    if (missing) {
      toast.error(missing === "1" ? "Add a note about your day." : "Add tomorrow’s plan.");
      if (options.focus) move(missing);
      else top.current?.querySelector<HTMLElement>('[data-report-id="' + missing + '"] textarea')?.focus();
      return;
    }
    save({ ...r, additionalQuestions: extra.filter((q) => q.answer.trim()) });
  }
  return (
    <>
      <form onSubmit={onSubmit} className="reflection-editor">
        <div ref={top} className="scroll-mt-20">
          <div className="q-between flex-wrap mb-5">
            <div className="q-switch">
              <button
                type="button"
                aria-pressed={!options.focus}
                onClick={() => update({ ...options, focus: false })}
              >
                Full report
              </button>
              <button
                type="button"
                aria-pressed={options.focus}
                onClick={() => update({ ...options, focus: true })}
              >
                One at a time
              </button>
            </div>
            <button type="button" className="q-link" onClick={() => open(true)}>
              Customize questions
            </button>
          </div>
          {volatile && (
            <p role="status" className="text-sm text-amber-200">
              Browser storage is off. Submit before leaving this page.
            </p>
          )}
          <div className="q-between text-xs text-muted-foreground mb-3">
            <span>
              {count} of {sections.length} answered
            </span>
            <span>Today and tomorrow required</span>
          </div>
          <div className="flex gap-1.5">
            {sections.map((section, i) => (
              <button
                key={section.id}
                type="button"
                aria-current={options.focus && i === index ? "step" : undefined}
                onClick={() => {
                  if (options.focus) move(section.id);
                  else
                    top.current
                      ?.querySelector<HTMLElement>('[data-report-id="' + section.id + '"]')
                      ?.scrollIntoView({ block: "start" });
                }}
                title={section.title}
                aria-label={"Go to " + section.title}
                className="flex-1 py-2 cursor-pointer"
              >
                <span
                  className={cn(
                    "block h-1 rounded-full",
                    section.filled
                      ? "bg-primary"
                      : options.focus && i === index
                        ? "bg-white/65"
                        : "bg-white/15",
                  )}
                />
              </button>
            ))}
          </div>
          {sections.map((s, i) => (
            <div
              tabIndex={-1}
              key={s.id}
              hidden={options.focus && index !== i}
              data-active={i === index}
              data-report-id={s.id}
              className="pt-5 scroll-mt-14 outline-none"
            >
              <JournalSection number={i + 1} title={s.title}>
                {s.content}
              </JournalSection>
            </div>
          ))}
          <div className="flex items-center gap-3">
            {options.focus && index > 0 && (
              <button type="button" className="q-layout" onClick={() => move(sections[index - 1].id)}>
                Previous
              </button>
            )}
            <button type="submit" className="q-action flex-1 disabled:opacity-50" disabled={saving}>
              {options.focus && !last
                ? "Next"
                : saving
                  ? "Saving…"
                  : preview
                    ? "Preview report"
                    : initialResponses
                      ? "Update report"
                      : "Save report"}
            </button>
          </div>
        </div>
      </form>
      {customize && (
        <ReportSettings value={options} update={update} close={() => open(false)} preview={preview} />
      )}
    </>
  );
}

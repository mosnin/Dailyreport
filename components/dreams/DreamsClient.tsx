"use client";

import { Meter } from "@/components/charts/Meter";

import { Confirm } from "@/components/ui/confirm";
import { Button, Pressable } from "@/components/ui/button";
import { ScoreRing } from "@/components/bento/ScoreRing";

import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation, useAction } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import Link from "next/link";
import { todayString } from "@/lib/utils";
import { DreamsManagement } from "./DreamsManagement";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";

// ── Countdown ring ─────────────────────────────────────────────────────────

function CountdownRing({ seconds, total = 60 }: { seconds: number; total?: number }) {
  return (
    <ScoreRing size={108} stroke={7} value={100 * seconds / total} label="Time remaining" animate={false}>
      <span className="text-2xl font-semibold tabular-nums">{seconds}</span>
    </ScoreRing>
  );
}

function ScenarioCard({
  index,
  title,
  description,
  completed,
  onStart,
}: {
  index: number;
  title: string;
  description: string;
  completed: boolean;
  onStart: () => void;
}) {
  return (
    <BentoCard
      className={cn(
        "flex flex-col gap-3 transition-colors",
        completed &&
          "border-primary dark:border-neutral-500/50 bg-neutral-900/50 dark:bg-neutral-950/20"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="numeral text-xs font-semibold text-primary">
          {String(index + 1).padStart(2, "0")}
        </span>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-foreground mb-1.5 leading-snug">
          {title}
        </h3>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {description}
        </p>
      </div>

      <div className="mt-auto pt-1">
        {completed ? (
          <span className="text-xs font-medium text-primary dark:text-primary">
            Visualized
          </span>
        ) : (
          <Pressable
            onClick={onStart}
            className="flex items-center gap-1.5 text-xs font-medium text-primary hover:opacity-80 transition-opacity"
          >
            Start 60s
          </Pressable>
        )}
      </div>
    </BentoCard>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export function DreamsClient({ userId }: { userId: Id<"users"> }) {
  const todayStr = todayString();

  const viz = useQuery(api.visualizations.getForDate, { userId, date: todayStr });
  const generateVisualizations = useAction(api.ai.generateVisualizations);
  const markCompleted = useMutation(api.visualizations.markCompleted);

  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [phase, setPhase] = useState<"ready" | "timing" | "saving" | "done" | "retry">("ready");
  const [seconds, setSeconds] = useState(60);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const session = useRef(0);
  const revision = useRef(0);
  const saving = useRef(false);

  function clearTimer() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
  }
  useEffect(() => () => { clearTimer(); }, []);

  function openVisualization(idx:number) {
    clearTimer();
    session.current++;
    revision.current = viz?.generatedAt ?? 0;
    saving.current = false;
    setActiveIdx(idx);
    setPhase("ready");
    setSeconds(60);
  }
  async function finish() {
    if (!viz || activeIdx == null || saving.current) return;
    const id = session.current;
    saving.current = true;
    clearTimer();
    setPhase("saving");
    try {
      await markCompleted({vizId:viz._id, index:activeIdx, generatedAt:revision.current});
      if (id === session.current) setPhase("done");
    } catch {
      if (id === session.current) setPhase("retry");
    } finally { if (id === session.current) saving.current = false; }
  }
  function startTimer() {
    if (intervalRef.current) return;
    const end = Date.now()+60_000;
    setPhase("timing");
    setSeconds(60);
    intervalRef.current = setInterval(() => {
      const left = Math.max(0,Math.ceil((end-Date.now())/1000));
      setSeconds(left);
      if (left === 0) void finish();
    },250);
  }
  function closeDialog() {
    session.current++;
    clearTimer();
    setPhase("ready");
    setSeconds(60);
    setActiveIdx(null);
  }
  async function handleRegenerate() {
    if (generating) return;
    setGenerating(true);
    setGenError(null);
    try {
      await generateVisualizations({userId, date:todayStr, force:!!viz});
    } catch {
      setGenError("Couldn’t create visualizations. Your goals are still here. Try again later.");
    } finally { setGenerating(false); }
  }

  const scenarios = viz?.scenarios ?? [];
  const completedSet = new Set(viz?.completedIndexes ?? []);
  const completedCount = completedSet.size;
  const totalCount = scenarios.length;
  const allDone = scenarios.length > 0 && completedCount >= scenarios.length;

  const activeScenario = activeIdx !== null ? scenarios[activeIdx] : null;

  // ── Loading / generating state ─────────────────────────────────────────

  if (viz === undefined || (viz === null && generating)) {
    return (
      <div className="max-w-3xl mx-auto space-y-10">
        <DreamsManagement userId={userId} />
        <div className="border-t border-border" />
        <div>
          <PageHeader eyebrow="Practice" title="Today's Visualizations" />
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <p className="text-sm text-muted-foreground">
              {generating ? "Creating visualizations…" : "Loading your practice…"}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-10">
      {/* ── Dream management ── */}
      <DreamsManagement userId={userId} />

      {/* ── Divider ── */}
      <div className="border-t border-border" />

      {/* ── Visualizations ── */}
      <section className="space-y-0">
      {/* ── Header ── */}
      <PageHeader
        eyebrow="Practice"
        title="Today's Visualizations"
        subtitle={new Date().toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}
        action={
          <div className="flex items-center gap-2">
            <Link
              href="/customize"
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 dark:border-white/10 text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-white/5 transition-colors"
            >
              Style →
            </Link>
          </div>
        }
      />

      <div className="rq-review-choice mb-6">
        <p>Share your goals, open problems and visualization preferences with OpenAI to create scenes for practice.</p>
        {scenarios.length ? <Confirm title="Replace today’s scenes?"
          detail="This removes today’s scenes and resets their completions. Your goals and other days stay unchanged."
          action="Replace scenes" onConfirm={handleRegenerate} disabled={generating} className="rq-text-link">
          {generating ? "Creating…" : "Replace scenes"}
        </Confirm> : <Button disabled={generating} onClick={handleRegenerate}>Create scenes</Button>}
      </div>
      {totalCount>0 && <div className="mb-8">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
            <span className="numeral">{completedCount}</span> of <span className="numeral">{totalCount}</span> visualized
          </span>
          {allDone && (
            <span className="text-xs font-medium text-primary dark:text-primary">
              Complete for today
            </span>
          )}
        </div>
        <Meter value={completedCount} max={totalCount} label="Visualizations completed" />
      </div>}

      {genError && (
        <p className="text-sm text-destructive mb-6">{genError}</p>
      )}

      {/* ── All done state ── */}
      {allDone && (
        <div className="mb-8 rounded-2xl border border-primary dark:border-neutral-500/50 bg-neutral-900 dark:bg-neutral-950/20 p-6 text-center">
          <p className="font-semibold text-primary dark:text-primary">
            All {totalCount} visualizations complete.
          </p>
          <p className="text-sm text-primary dark:text-primary mt-1">
            Come back tomorrow for a fresh set.
          </p>
        </div>
      )}

      {/* ── Cards grid ── */}
      {scenarios.length > 0 ? (
        <div className="grid sm:grid-cols-2 gap-4">
          {scenarios.map((s, i) => (
            <ScenarioCard
              key={i}
              index={i}
              title={s.title}
              description={s.description}
              completed={completedSet.has(i)}
              onStart={() => openVisualization(i)}
            />
          ))}
        </div>
      ) : (
        !generating && (
          <div className="text-center py-16 text-neutral-400 dark:text-neutral-400">
            <p className="text-sm">Your scenes will appear here.</p>
          </div>
        )
      )}

      {/* ── Visualization dialog ── */}
      <Dialog open={activeIdx !== null} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="max-w-md max-h-[88dvh] gap-0 p-0 sm:p-0 overflow-y-auto">
          <DialogTitle className="sr-only">
            {activeScenario?.title ?? "Visualization"}
          </DialogTitle>

          {/* Header bar */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
                Visualization {activeIdx !== null ? activeIdx + 1 : ""} of {totalCount}
              </span>
            </div>
          </div>

          <div className="px-6 py-6 space-y-6">
            {activeScenario && (
              <>
                <div>
                  <h2 className="text-base font-semibold mb-3 leading-snug">
                    {activeScenario.title}
                  </h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {activeScenario.description}
                  </p>
                </div>

                {/* Phase: ready */}
                {phase === "ready" && (
                  <div className="flex flex-col items-center gap-4 pt-2">
                    <p className="text-xs text-neutral-400 dark:text-neutral-500 text-center">
                      Read the scene above. When you&rsquo;re ready, close your eyes and begin.
                    </p>
                    <Pressable
                      onClick={startTimer}
                      className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-primary hover:bg-white text-primary-foreground text-sm font-medium transition-colors"
                    >
                      Begin 60 seconds
                    </Pressable>
                  </div>
                )}

                {/* Phase: timing */}
                {phase === "timing" && (
                  <div className="flex flex-col items-center gap-4">
                    <CountdownRing seconds={seconds} />
                    <p className="text-xs text-neutral-400 dark:text-neutral-500 text-center">
                      Close your eyes. Breathe slowly. See it clearly.
                    </p>
                    <Pressable
                      onClick={finish}
                      className="text-xs text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors"
                    >
                      Finish early and save
                    </Pressable>
                  </div>
                )}

                {phase === "saving" && <p role="status">Saving…</p>}
                {phase === "retry" && <div role="alert" className="grid gap-3">
                  <p>Couldn’t save your practice. Retry or reopen today’s scenes.</p>
                  <Button onClick={finish}>Try again</Button>
                </div>}
                {phase === "done" && (
                  <div className="flex flex-col items-center gap-4 pt-2">
                    <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Visualization complete.
                    </p>
                    <div className="flex items-center gap-3">
                      <Pressable
                        onClick={closeDialog}
                        className="px-4 py-2 text-sm text-neutral-500 hover:text-neutral-900 dark:hover:text-white transition-colors"
                      >
                        Close
                      </Pressable>
                      {activeIdx !== null && activeIdx < scenarios.length - 1 && !completedSet.has(activeIdx + 1) && (
                        <Pressable
                          onClick={() => {
                            const nextIdx = activeIdx + 1;
                            openVisualization(nextIdx);
                          }}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary hover:bg-white text-primary-foreground text-sm font-medium transition-colors"
                        >
                          Next
                        </Pressable>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
      </section>
    </div>
  );
}

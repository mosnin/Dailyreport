"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import { useQuery, useMutation, useAction } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { useToday } from "@/hooks/useReportCalendar";
import { Button, Pressable } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Confirm } from "@/components/ui/confirm";
import { Skeleton } from "@/components/ui/skeleton";
import { ScoreRing } from "@/components/bento/ScoreRing";
import { PageHeader } from "@/components/bento/PageHeader";
import { Meter } from "@/components/charts/Meter";
import { ArrowUpRight, Check, Play, SlidersHorizontal } from "@/components/icons";
import { DreamsManagement } from "./DreamsManagement";

type Practice =
  | { day: string; dream: Doc<"dreams"> }
  | { day: string; index: number; source: Doc<"visualizations"> };

function Rehearsal({
  userId,
  practice,
  close,
  next,
}: {
  userId: Id<"users">;
  practice: Practice;
  close: () => void;
  next?: () => void;
}) {
  const [phase, set] = useState<"ready" | "running" | "saving" | "saved" | "retry">("ready");
  const [remaining, tick] = useState(60);
  const lock = useRef(false);
  const save = useMutation(api.visualizations.rehearse);
  const mark = useMutation(api.visualizations.markCompleted);
  const personal = "dream" in practice;
  const scene = personal
    ? {
        title: practice.dream.title,
        description:
          "Picture the setting. What do you notice first? Imagine your next step and how you’ll respond if something goes wrong.",
      }
    : practice.source.scenarios[practice.index];
  async function finish() {
    if (lock.current) return;
    lock.current = true;
    set("saving");
    try {
      if (personal) {
        await save({
          userId,
          date: practice.day,
          dreamId: practice.dream._id,
          expectedTitle: practice.dream.title,
        });
      } else {
        await mark({
          vizId: practice.source._id,
          index: practice.index,
          generatedAt: practice.source.generatedAt,
        });
      }
      set("saved");
    } catch {
      set("retry");
      lock.current = false;
    }
  }
  const expired = useEffectEvent(() => {
    void finish();
  });
  useEffect(() => {
    if (phase !== "running") return;
    const end = Date.now() + 60000;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.min(60, Math.ceil((end - Date.now()) / 1000)));
      tick(seconds);
      if (!seconds) {
        window.clearInterval(timer);
        expired();
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase]);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && phase !== "saving") close();
      }}
    >
      <DialogContent className="rq-round rq-rehearsal" showCloseButton={phase !== "saving"}>
        <p>{personal ? "Personal vision" : "Guided scene " + (practice.index + 1)}</p>
        <DialogTitle>{scene.title}</DialogTitle>
        <DialogDescription>{scene.description}</DialogDescription>
        {phase === "ready" && <Button onClick={() => set("running")}>Begin 60 seconds</Button>}
        {phase === "running" && (
          <div className="grid gap-3 justify-items-center">
            <ScoreRing
              value={(remaining / 60) * 100}
              size={110}
              stroke={7}
              animate={false}
              label="Time remaining"
            >
              <span role="timer" className="text-2xl tabular-nums">
                {remaining}
                <span className="sr-only">{remaining === 1 ? " second left" : " seconds left"}</span>
              </span>
            </ScoreRing>
            <Button variant="secondary" onClick={finish}>
              Finish early and save
            </Button>
          </div>
        )}
        {phase === "saving" && <p role="status">Saving…</p>}
        {phase === "retry" && (
          <>
            <p role="alert">We couldn’t save your practice. Try again. If the scene changed, reopen it first.</p>
            <Button onClick={finish}>Try again</Button>
          </>
        )}
        {phase === "saved" && (
          <>
            <p role="status" className="flex items-center gap-2">
              <Check size={18} />
              Practice saved.
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant={next ? "secondary" : "primary"} onClick={close}>
                Done
              </Button>
              {next && <Button onClick={next}>Next scene</Button>}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function DreamsClient({ userId }: { userId: Id<"users"> }) {
  const day = useToday();
  const viz = useQuery(api.visualizations.getForDate, { userId, date: day });
  const generate = useAction(api.ai.generateVisualizations);
  const [pending, wait] = useState(false);
  const [error, fail] = useState("");
  const [practice, show] = useState<Practice | null>(null);
  const scenarios = viz?.scenarios ?? [];
  const count = scenarios.length;
  const completed = new Set(viz?.completedIndexes);
  const ok = new Set<string>(viz?.rehearsals?.map((r) => r.dreamId));
  async function create() {
    if (pending || viz === undefined) return;
    fail("");
    wait(true);
    try {
      await generate({ userId, date: day, force: count > 0 });
    } catch {
      fail("We couldn’t create scenes. You can still practice a personal vision.");
    } finally {
      wait(false);
    }
  }
  const following =
    practice && "index" in practice && viz && practice.source.generatedAt === viz.generatedAt
      ? scenarios.findIndex((_, i) => i > practice.index && !completed.has(i))
      : -1;
  return (
    <div className="rq-reflect max-w-2xl mx-auto space-y-5">
      <PageHeader
        eyebrow={format(parseISO(day), "EEEE, MMMM d")}
        title="Visualization"
        action={
          <Link href={"/calendar?date=" + day + "&view=rituals"} className="rq-text-link min-h-11">
            View history
            <ArrowUpRight />
          </Link>
        }
      />
      {viz === undefined ? (
        <Skeleton className="w-full h-56" />
      ) : (
        <DreamsManagement userId={userId} completed={ok} open={(dream) => show({ day, dream })} />
      )}
      {!!count && viz && (
        <section className="space-y-4">
          <div className="flex items-center gap-3 justify-between">
            <h2>Guided scenes</h2>
            <span role="status" className="text-sm text-muted-foreground">
              {completed.size === count
                ? "Complete for today"
                : completed.size + " of " + count + " complete"}
            </span>
          </div>
          <Meter label="Scenes completed" value={completed.size} max={count} />
          <div className="grid gap-3">
            {scenarios.map((scene, index) => (
              <Pressable
                key={viz.generatedAt + "-" + index}
                disabled={pending}
                className="rq-scene"
                onClick={() => show({ day, index, source: viz })}
              >
                <span className="tabular-nums">{String(index + 1).padStart(2, "0")}</span>
                <span>{scene.title}</span>
                {completed.has(index) ? (
                  <>
                    <Check size={18} />
                    <span className="sr-only">Completed</span>
                  </>
                ) : (
                  <Play size={18} />
                )}
              </Pressable>
            ))}
          </div>
        </section>
      )}
      {viz !== undefined && (
        <details className="rq-draft-choice">
          <DisclosureTitle>{count ? "Change guided scenes" : "Create guided scenes with AI"}</DisclosureTitle>
          <div className="rq-review-choice">
            <p>
              OpenAI uses your visions, goals, open problems and writing preferences to draft one-minute scenes.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              {count ? (
                <Confirm
                  title="Replace today’s guided scenes?"
                  detail="This replaces today’s guided scenes and clears their progress. Your personal practice and earlier sessions stay on your calendar."
                  action="Replace scenes"
                  onConfirm={create}
                  disabled={pending}
                  className="rq-text-link min-h-11"
                >
                  {pending ? "Creating…" : "Replace scenes"}
                </Confirm>
              ) : (
                <Button disabled={pending} onClick={create}>
                  {pending ? "Creating…" : "Create scenes"}
                </Button>
              )}
              <Link className="rq-text-link min-h-11" href="/customize?style=visualization">
                <SlidersHorizontal />
                Scene style
              </Link>
            </div>
            {error && <p role="alert">{error}</p>}
          </div>
        </details>
      )}
      {practice && (
        <Rehearsal
          key={"index" in practice ? practice.index : practice.dream._id}
          practice={practice}
          close={() => show(null)}
          userId={userId}
          next={viz && following !== -1 ? () => show({ day, source: viz, index: following }) : undefined}
        />
      )}
    </div>
  );
}

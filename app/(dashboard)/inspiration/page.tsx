"use client";

import { Confirm } from "@/components/ui/confirm";
import { Pressable } from "@/components/ui/button";
import { useState } from "react";
import { useQuery, useAction } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, todayString } from "@/lib/utils";
import { toast } from "@/components/ui/notifications";
import { motion, AnimatePresence } from "motion/react";
import { fadeUp, listVariants, itemVariants } from "@/lib/motion";
import { PageHeader } from "@/components/bento/PageHeader";

// ── Principle badge colors ────────────────────────────────────────────────

const PRINCIPLE_COLORS: Record<string, string> = {
  "Focus":       "bg-neutral-200/10 text-neutral-200 dark:text-neutral-200",
  "Momentum":    "bg-primary/10 text-primary dark:text-primary",
  "Resilience":  "bg-neutral-300/10 text-neutral-300 dark:text-neutral-300",
  "Perspective": "bg-neutral-200/10 text-neutral-200 dark:text-neutral-200",
  "Discipline":  "bg-neutral-300/10 text-neutral-300 dark:text-neutral-300",
  "Relationships": "bg-primary/10 text-primary dark:text-primary",
  "Energy":      "bg-neutral-200/10 text-neutral-200 dark:text-neutral-200",
  "Clarity":     "bg-primary/10 text-primary dark:text-primary",
  "Courage":     "bg-neutral-200/10 text-neutral-200 dark:text-neutral-200",
  "Growth":      "bg-primary/10 text-primary dark:text-primary",
};

function PrincipleBadge({ principle, inverted }: { principle: string; inverted?: boolean }) {
  const cls = inverted
    ? "bg-background/15 text-background"
    : (PRINCIPLE_COLORS[principle] ?? "bg-muted text-muted-foreground");
  return (
    <span className={cn("text-[11px] font-semibold px-2 py-0.5 rounded-full", cls)}>
      {principle}
    </span>
  );
}

// ── Featured card (index === 0) ───────────────────────────────────────────

function FeaturedCard({ story }: { story: { title: string; principle: string; story: string } }) {
  return (
    <motion.div
      variants={itemVariants}
      className="rounded-2xl bg-foreground text-background p-7 space-y-4"
    >
      <PrincipleBadge principle={story.principle} inverted />
      <p className="font-heading text-[1.35rem] font-semibold leading-snug">{story.title}</p>
      <p className="text-sm leading-[1.9] text-background/75 whitespace-pre-line">{story.story}</p>
    </motion.div>
  );
}

// ── Compact story card (index >= 1) ──────────────────────────────────────

function StoryCard({
  story,
  index,
}: {
  story: { title: string; principle: string; story: string };
  index: number;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <motion.div variants={itemVariants} className="rounded-xl border border-border bg-card overflow-hidden">
      <Pressable
        onClick={() => setExpanded((v) => !v)}
        className="w-full text-left px-4 py-3.5 hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <PrincipleBadge principle={story.principle} />
            </div>
            <p className="font-medium text-sm leading-snug">{story.title}</p>
          </div>
          <span className="text-xs text-muted-foreground shrink-0">{expanded ? "Hide" : "Read"}</span>
        </div>
      </Pressable>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-1 border-t border-border/50">
              <p className="text-sm leading-[1.8] text-foreground/85 whitespace-pre-line">
                {story.story}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Skeleton cards ────────────────────────────────────────────────────────

function StorySkeleton({ index }: { index: number }) {
  if (index === 0) {
    return (
      <div className="rounded-2xl bg-muted/60 min-h-[180px] p-7 space-y-4">
        <Skeleton className="h-5 w-1/4 rounded-full" />
        <Skeleton className="h-6 w-3/4" />
        <div className="space-y-2 pt-1">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3.5 space-y-2">
      <Skeleton className="h-4 w-1/4 rounded-full" />
      <Skeleton className="h-4 w-2/3" />
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────

export default function InspirationPage() {
  const { convexUserId, isLoading } = useConvexUser();
  const today = todayString();

  const existing = useQuery(
    api.aiInternal.getInspirationForDatePublic,
    convexUserId ? { userId: convexUserId, date: today } : "skip"
  );

  const generateInspirations = useAction(api.ai.generateInspirations);

  const [generating, setGenerating] = useState(false);
  const [stories, setStories] = useState<{ title: string; principle: string; story: string }[] | null>(null);

  async function handleRegenerate() {
    if (!convexUserId || generating) return;
    setGenerating(true);
    try {
      const result = await generateInspirations({ userId: convexUserId, force: !!existing, date:today });
      if (Array.isArray(result) && result.length > 0) {
        setStories(result);
        toast.success("Stories saved.");
      } else { toast.error("Couldn’t create stories. Try again later."); }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Generation failed.";
      toast.error(msg.includes("Daily limit") ? msg : "Generation failed. Try again later.");
    } finally {
      setGenerating(false);
    }
  }

  if (isLoading || !convexUserId || existing === undefined) {
    return (
      <div className="max-w-xl space-y-4">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-4 w-64" />
        {[0, 1, 2, 3, 4].map((i) => <StorySkeleton key={i} index={i} />)}
      </div>
    );
  }

  const displayStories = stories ?? (existing?.stories ?? null);
  const showSkeletons = generating && !displayStories;

  return (
    <div className="max-w-xl mx-auto space-y-6">
      {/* Header */}
      <PageHeader
        eyebrow="Practice"
        title="Inspiration"
        subtitle="Short stories for today’s practice."
      />
      <div className="rq-review-choice">
        <p>Share recent activity, energy notes, goals and problems with OpenAI to create stories for today.</p>
        {displayStories?.length ? <Confirm title="Replace today’s stories?"
          detail="You’ll get a new set for today. You won’t be able to reopen the current set."
          action="Replace stories" disabled={generating} onConfirm={handleRegenerate} className="rq-text-link">
          {generating ? "Creating…" : "Replace stories"}
        </Confirm> : <Pressable onClick={handleRegenerate} disabled={generating} className="rq-primary-link">
          {generating ? "Creating…" : "Create stories"}
        </Pressable>}
      </div>

      {/* Content */}
      {showSkeletons ? (
        <>
          <div className="text-sm text-muted-foreground animate-pulse text-center py-2">
            Creating stories…
          </div>
          {[0, 1, 2, 3, 4].map((i) => <StorySkeleton key={i} index={i} />)}
        </>
      ) : displayStories && displayStories.length > 0 ? (
        <motion.div
          className="space-y-3"
          variants={listVariants}
          initial="hidden"
          animate="visible"
        >
          {/* Featured first card */}
          {displayStories.length > 0 && (
            <FeaturedCard story={displayStories[0]} />
          )}

          {/* Rest as compact list */}
          {displayStories.length > 1 && (
            <div className="space-y-2">
              {displayStories.slice(1).map((story, i) => (
                <StoryCard key={i} story={story} index={i + 1} />
              ))}
            </div>
          )}

        </motion.div>
      ) : !generating ? (
        <motion.div {...fadeUp(0.1)} className="text-center py-16 space-y-4">
          <div>
            <p className="font-semibold">No stories yet</p>
          </div>
        </motion.div>
      ) : null}
    </div>
  );
}

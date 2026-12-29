"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { useConvexUser } from "@/hooks/useConvexUser";
import { api } from "@/convex/_generated/api";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { Meter } from "@/components/charts/Meter";
import { Button, Pressable } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Segments } from "@/components/ui/segments";
import { Confirm } from "@/components/ui/confirm";
import { toast } from "@/components/ui/notifications";
import { ArrowUpRight, Pencil, Plus, Trash2, Check } from "@/components/icons";
import { GoalLink, useGoalLinks } from "@/components/goals/GoalLinks";
import { PlanEditor } from "@/components/practice/PlanEditor";
import type { GoalOption } from "@/lib/practice";
import { isDay } from "@/lib/progress";

type Practice = FunctionReturnType<typeof api.growth.list>[number];
const views = [
  { value: "all", label: "All" },
  { value: "skill", label: "Skills" },
  { value: "fear", label: "Fears" },
  { value: "achieved", label: "Achieved" },
] as const;
function Skill({ item, goals }: { item: Practice; goals?: GoalOption[] }) {
  const [editing, edit] = useState(false);
  const [waiting, wait] = useState(false);
  const update = useMutation(api.growth.update);
  const remove = useMutation(api.growth.remove);
  const done = item.status === "achieved";
  const label = item.type === "skill" ? "Skill" : "Fear";
  const identity = { id: item._id, expectedUpdatedAt: item.updatedAt };
  async function celebrate() {
    wait(true);
    try {
      await update({ ...identity, status: "achieved", progress: 100 });
      toast.success("Marked as achieved.");
    } catch {
      toast.error("We couldn’t confirm the change. Check your progress and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <BentoCard className="rq-plan-card">
      <div className="rq-plan-head">
        <div className="flex-1">
          <p>
            {label} · {done ? "Achieved" : item.status === "paused" ? "Paused" : "Active"}
            {!done &&
              item.targetDate &&
              isDay(item.targetDate) &&
              " · By " + format(parseISO(item.targetDate), "MMM d, yyyy")}
          </p>
          <h2>{item.title}</h2>
        </div>
        <div className="flex">
          <Pressable className="rq-icon" aria-label={"Edit " + item.title} onClick={() => edit(true)}>
            <Pencil />
          </Pressable>
          <Confirm
            label={"Delete " + item.title}
            className="rq-icon"
            title={"Delete this " + label.toLowerCase() + "?"}
            action={"Delete " + label.toLowerCase()}
            detail={"“" + item.title + "” and its progress will be permanently deleted. Your study sessions stay in the log."}
            onConfirm={async () => {
              await remove(identity);
              toast.success(label + " removed.");
            }}
          >
            <Trash2 />
          </Confirm>
        </div>
      </div>
      {item.description && <p className="rq-plan-detail">{item.description}</p>}
      <div className="flex gap-3 items-center mt-4">
        <div className="flex-1">
          <Meter value={item.progress} label={label + " progress"} height={7} />
        </div>
        <span className="text-sm tabular-nums">{item.progress}%</span>
      </div>
      <div className="flex flex-wrap gap-x-5">
        <GoalLink options={goals} id={item.linkedGoalId} />
        {item.practice && (
          <Link
            href={"/reports/education?entry=" + encodeURIComponent(item.practice.latest)}
            className="rq-text-link min-h-11"
          >
            {item.practice.sessions === 1 ? "1 session" : item.practice.sessions + " sessions"} ·{" "}
            {item.practice.minutes} min
            <ArrowUpRight />
          </Link>
        )}
      </div>
      <div className="rq-plan-actions">
        <Link
          className="rq-text-link min-h-11"
          href={"/reports/education?practice=" + encodeURIComponent(item._id)}
        >
          Log practice
          <ArrowUpRight />
        </Link>
        {done ? (
          <Pressable className="rq-text-link min-h-11 ml-auto" onClick={() => edit(true)}>
            Review progress
          </Pressable>
        ) : (
          <Pressable className="rq-text-link min-h-11 ml-auto" onClick={celebrate} disabled={waiting}>
            <Check />
            Mark achieved
          </Pressable>
        )}
      </div>
      {editing && (
        <PlanEditor kind="growth" item={item} goals={goals} userId={item.userId} close={() => edit(false)} />
      )}
    </BentoCard>
  );
}
export default function GrowthPage() {
  const { convexUserId: userId } = useConvexUser();
  const items = useQuery(api.growth.list, userId ? { userId } : "skip");
  const goals = useGoalLinks(userId);
  const [creating, create] = useState(false);
  const [view, choose] = useState<(typeof views)[number]["value"]>("all");
  const matches = items?.filter(
    (i) => view === "all" || (view === "achieved" ? i.status === "achieved" : i.type === view),
  );
  return (
    <div className="rq-reflect max-w-4xl mx-auto">
      <PageHeader
        title="Skills & fears"
        eyebrow="Practice"
        action={
          <Button onClick={() => create(true)} disabled={!userId}>
            <Plus size={16} />
            Add
          </Button>
        }
      />
      {!items || !userId ? (
        <Skeleton className="w-full h-52" />
      ) : (
        <>
          <div className="rq-plan-filter">
            <Segments label="Practice filter" options={views} value={view} onChange={choose} />
            <Link className="rq-text-link min-h-11" href="/reports/education">
              Study log
              <ArrowUpRight />
            </Link>
          </div>
          {matches?.length ? (
            <div className="grid gap-4">
              {matches.map((item) => (
                <Skill goals={goals} item={item} key={item._id} />
              ))}
            </div>
          ) : (
            <BentoCard>
              <h2>{!items.length ? "Choose something to practice" : "No matches"}</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {!items.length
                  ? "Choose a skill to build or a fear to work through. Log what you tried after each session."
                  : "Choose All to see every skill and fear."}
              </p>
            </BentoCard>
          )}
          {creating && (
            <PlanEditor
              kind="growth"
              userId={userId}
              goals={goals}
              close={() => {
                create(false);
                choose("all");
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

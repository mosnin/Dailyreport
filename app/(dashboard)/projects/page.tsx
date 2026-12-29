"use client";

import { useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { Collapsible } from "@cloudflare/kumo/primitives/collapsible";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { useConvexUser } from "@/hooks/useConvexUser";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { ScoreRing } from "@/components/bento/ScoreRing";
import { Button, Pressable } from "@/components/ui/button";
import { toast } from "@/components/ui/notifications";
import { Skeleton } from "@/components/ui/skeleton";
import { Segments } from "@/components/ui/segments";
import { Confirm } from "@/components/ui/confirm";
import { ArrowUpRight, Archive, ChevronDown, Pencil, Plus, RotateCcw, Trash2 } from "@/components/icons";
import { GoalLink, useGoalLinks } from "@/components/goals/GoalLinks";
import { PlanEditor } from "@/components/practice/PlanEditor";
import { ProjectHistory } from "@/components/practice/ProjectHistory";
import { ProjectConnections } from "@/components/practice/Connections";
import { phases, type GoalOption } from "@/lib/practice";
import { isDay } from "@/lib/progress";

type Project = Doc<"projects">;
const views = [
  { value: "open", label: "Open" },
  { value: "done", label: "Done" },
  { value: "archive", label: "Archive" },
] as const;
function externalLink(project: Project) {
  if (!project.externalUrl || project.source === "manual") return;
  try {
    const url = new URL(project.externalUrl);
    const domain = project.source + ".com";
    if (url.protocol === "https:" && (url.hostname === domain || url.hostname.endsWith("." + domain)))
      return url.href;
  } catch {
    return;
  }
}

function ProjectCard({ project: p, goals }: { project: Project; goals?: GoalOption[] }) {
  const [expanded, expand] = useState(false);
  const [editing, edit] = useState(false);
  const [busy, wait] = useState(false);
  const update = useMutation(api.projects.update);
  const remove = useMutation(api.projects.remove);
  const details = useQuery(api.projects.get, expanded ? { projectId: p._id } : "skip");
  const source = externalLink(p);
  const status = phases.find((s) => s.value === p.status)?.label ?? p.status;
  const action = { projectId: p._id, expectedUpdatedAt: p.updatedAt };
  async function archive() {
    wait(true);
    try {
      await update({ ...action, archived: !p.archived });
      toast.success(p.archived ? "Project restored." : "Moved to Archive.");
    } catch {
      toast.error("We couldn’t confirm the move. Check the project status and try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <BentoCard className="rq-plan-card">
      <div className="rq-plan-head">
        <ScoreRing value={p.progress} label={p.title + " progress"} size={66} stroke={5}>
          <strong>{p.progress}%</strong>
        </ScoreRing>
        <div>
          <p>
            {status}
            {p.dueDate && isDay(p.dueDate) && " · Due " + format(parseISO(p.dueDate), "MMM d, yyyy")}
          </p>
          <h2>{p.title}</h2>
        </div>
        {!p.archived && (
          <Pressable className="rq-icon" aria-label={"Edit " + p.title} onClick={() => edit(true)}>
            <Pencil />
          </Pressable>
        )}
      </div>
      {p.description && <p className="rq-plan-detail">{p.description}</p>}
      <div className="flex flex-wrap gap-x-4">
        <GoalLink options={goals} id={p.linkedGoalId} />
        {source && (
          <a className="rq-text-link min-h-11" href={source} target="_blank" rel="noreferrer">
            {p.source === "clickup" ? "ClickUp" : "Trello"}
            <ArrowUpRight />
          </a>
        )}
      </div>
      <Collapsible.Root open={expanded} onOpenChange={expand}>
        <div className="rq-plan-actions">
          {!p.archived && p.status !== "done" && (
            <Link
              className="rq-text-link min-h-11"
              href={"/reports/projects?project=" + encodeURIComponent(p._id)}
            >
              Log progress
              <ArrowUpRight />
            </Link>
          )}
          <Collapsible.Trigger className="rq-text-link min-h-11">
            Updates
            <ChevronDown />
          </Collapsible.Trigger>
          <div className="flex items-center ml-auto">
            <Pressable
              className="rq-icon"
              aria-label={(p.archived ? "Restore " : "Archive ") + p.title}
              title={p.archived ? "Restore project" : "Archive project"}
              disabled={busy}
              onClick={archive}
            >
              {p.archived ? <RotateCcw /> : <Archive />}
            </Pressable>
            {p.archived && (
              <Confirm
                action="Delete project"
                title="Delete this project?"
                label={"Delete " + p.title}
                detail={"“" + p.title + "” and all its progress updates will be permanently deleted."}
                className="rq-icon"
                disabled={busy}
                onConfirm={async () => {
                  await remove(action);
                  toast.success("Project deleted.");
                }}
              >
                <Trash2 />
              </Confirm>
            )}
          </div>
        </div>
        <Collapsible.Panel>
          {details ? <ProjectHistory items={details.updates} /> : <Skeleton className="h-20 w-full" />}
        </Collapsible.Panel>
      </Collapsible.Root>
      {editing && (
        <PlanEditor item={p} kind="project" userId={p.userId} goals={goals} close={() => edit(false)} />
      )}
    </BentoCard>
  );
}

export default function ProjectsPage() {
  const { convexUserId: userId } = useConvexUser();
  const projects = useQuery(api.projects.list, userId ? { userId, includeArchived: true } : "skip");
  const goals = useGoalLinks(userId);
  const [creating, create] = useState(false);
  const [view, choose] = useState<(typeof views)[number]["value"]>("open");
  const matches = projects?.filter((p) =>
    view === "archive"
      ? p.archived
      : !p.archived && (view === "done" ? p.status === "done" : p.status !== "done"),
  );
  return (
    <div className="rq-reflect max-w-4xl mx-auto">
      <PageHeader
        title="Projects"
        eyebrow="Practice"
        action={
          <Button disabled={!userId} onClick={() => create(true)}>
            <Plus size={16} />
            New project
          </Button>
        }
      />
      {!projects || !userId ? (
        <Skeleton className="w-full h-52" />
      ) : (
        <>
          <div className="rq-plan-filter">
            <Segments label="Project status" options={views} value={view} onChange={choose} />
            <Link className="rq-text-link min-h-11" href="/reports/projects">
              Project report
              <ArrowUpRight />
            </Link>
          </div>
          {matches?.length ? (
            <div className="grid gap-4">
              {matches.map((p) => (
                <ProjectCard project={p} goals={goals} key={p._id} />
              ))}
            </div>
          ) : (
            <BentoCard>
              <h2>
                {view === "archive"
                  ? "No archived projects"
                  : view === "done"
                    ? "No completed projects"
                    : "No open projects"}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {view === "archive"
                  ? "Archive a project to hide it from open projects and keep its updates."
                  : view === "done"
                    ? "Projects move here when they reach 100%."
                    : "Create a project to track milestones and hours."}
              </p>
            </BentoCard>
          )}
          <ProjectConnections userId={userId} />
          {creating && (
            <PlanEditor kind="project" userId={userId} goals={goals} saved={status=>choose(status==="done"?"done":"open")} close={() => create(false)} />
          )}
        </>
      )}
    </div>
  );
}

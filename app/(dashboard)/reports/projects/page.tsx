"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { format, parseISO } from "date-fns";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useToday } from "@/hooks/useReportCalendar";
import { Button, Pressable } from "@/components/ui/button";
import { Form, Input, Textarea, Picker } from "@/components/ui/fields";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/notifications";
import { ArrowUpRight } from "@/components/icons";
import { PageHeader } from "@/components/bento/PageHeader";
import { BentoCard } from "@/components/bento/BentoCard";
import { Completion } from "@/components/practice/PlanEditor";
import { ProjectHistory } from "@/components/practice/ProjectHistory";
import { GoalLink, useGoalLinks } from "@/components/goals/GoalLinks";

type Draft = { date: string; progress: string; note: string; hours: string; version: number };
function ProjectReport() {
  const { convexUserId: userId } = useConvexUser();
  const list = useQuery(api.projects.list, userId ? { userId, includeArchived: true } : "skip");
  const updates = useQuery(api.projects.recentUpdates, userId ? { userId, days: 90 } : "skip");
  const goals = useGoalLinks(userId);
  const save = useMutation(api.projects.addUpdate);
  const query = useSearchParams();
  const [selected, choose] = useState(query.get("project") ?? "");
  const [drafts, keep] = useState<Record<string, Draft>>({});
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const today = useToday();
  const active = list?.filter((p) => !p.archived && p.status !== "done");
  const project = active?.find((p) => p._id === selected) ?? active?.[0];
  const id = project?._id;
  const draft =
    id && drafts[id]
      ? drafts[id]
      : { date: today, progress: String(project?.progress ?? 0), note: "", hours: "", version: project?.updatedAt ?? 0 };
  const dirty =
    !!project &&
    (draft.hours !== "" ||
      !!draft.note.trim() ||
      (draft.progress !== "" && Number(draft.progress) !== project.progress));
  const stale = dirty && draft.version !== project?.updatedAt;
  function change(fields: Partial<Draft>) {
    if (!id) return;
    keep((before) => ({ ...before, [id]: { ...draft, ...fields } }));
    fail("");
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!userId || !id || !dirty || busy || stale) return;
    wait(true);
    fail("");
    try {
      await save({
        userId,
        projectId: id,
        progress: Number(draft.progress),
        note: draft.note.trim() || undefined,
        date: draft.date,
        hoursSpent: draft.hours === "" ? undefined : Number(draft.hours),
        expectedUpdatedAt: draft.version,
      });
      keep((before) => {
        const next = { ...before };
        delete next[id];
        return next;
      });
      toast.success(Number(draft.progress) === 100 ? "Project completed." : "Progress saved.");
    } catch {
      fail("We couldn’t confirm the save. Check your updates before trying again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="rq-reflect max-w-3xl mx-auto space-y-5">
      <PageHeader
        title="Project report"
        eyebrow={format(parseISO(draft.date), "EEEE, MMM d")}
        action={
          <Link className="rq-text-link min-h-11" href="/projects">
            Projects
            <ArrowUpRight />
          </Link>
        }
      />
      {!userId || !list ? (
        <Skeleton className="w-full h-64" />
      ) : !project ? (
        <BentoCard>
          <h2>No open projects</h2>
          <p className="text-sm text-muted-foreground">Create a project or reopen one to log progress.</p>
          <Link className="rq-text-link min-h-11" href="/projects">
            Manage projects
            <ArrowUpRight />
          </Link>
        </BentoCard>
      ) : (
        <BentoCard>
          <Form onSubmit={submit} className="rq-entry rq-plan-entry">
            <fieldset disabled={busy} className="grid gap-4">
              <label>
                Project
                <Picker
                  value={project._id}
                  onChange={(e) => {
                    choose(e.target.value);
                    fail("");
                    window.history.replaceState(
                      null,
                      "",
                      "/reports/projects?project=" + encodeURIComponent(e.target.value),
                    );
                  }}
                >
                  {active?.map((p) => (
                    <option value={p._id} key={p._id}>
                      {p.title}
                    </option>
                  ))}
                </Picker>
              </label>
              {project.description && (
                <p className="text-muted-foreground text-sm whitespace-pre-wrap">{project.description}</p>
              )}
              <GoalLink options={goals} id={project.linkedGoalId} />
              <Completion value={draft.progress} onChange={(progress) => change({ progress })} />
              <label>
                Time spent (hours)
                <Input
                  type="number"
                  step="any"
                  min="0"
                  max="24"
                  inputMode="decimal"
                  value={draft.hours}
                  onChange={(e) => change({ hours: e.target.value })}
                />
              </label>
              <label>
                What changed?
                <Textarea rows={3} value={draft.note} onChange={(e) => change({ note: e.target.value })} />
              </label>
              {stale ? (
                <div role="alert">
                  This project changed elsewhere. The latest progress is {project.progress}%. You can keep your note and hours.
                  <Pressable
                    className="rq-text-link ml-2 min-h-11"
                    type="button"
                    onClick={() => change({ version: project.updatedAt, progress: String(project.progress) })}
                  >
                    Use latest percentage
                  </Pressable>
                </div>
              ) : error ? (
                <p role="alert">{error}</p>
              ) : null}
              <div className="flex justify-end">
                <Button type="submit" disabled={!dirty || busy || stale || draft.progress === ""}>
                  {busy ? "Saving…" : Number(draft.progress) === 100 ? "Complete project" : "Log progress"}
                </Button>
              </div>
            </fieldset>
          </Form>
        </BentoCard>
      )}
      {updates && updates.length > 0 && (
        <BentoCard>
          <h2>Updates · last 90 days</h2>
          <ProjectHistory items={updates} projects={list} />
        </BentoCard>
      )}
    </div>
  );
}

export default function ProjectProgressReport() {
  return (
    <Suspense fallback={<Skeleton className="w-full h-64" />}>
      <ProjectReport />
    </Suspense>
  );
}

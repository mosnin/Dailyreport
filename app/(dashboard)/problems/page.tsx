"use client";

import Link from "next/link";
import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Collapsible } from "@cloudflare/kumo/primitives/collapsible";
import { useQuery, useMutation, useAction } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { PageHeader } from "@/components/bento/PageHeader";
import { Button } from "@/components/ui/button";
import { Segments } from "@/components/ui/segments";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/notifications";
import { ArrowUpRight, ChevronDown, Plus, Puzzle } from "@/components/icons";

export default function ProblemsPage() {
  const { convexUserId: userId } = useConvexUser();
  const issues = useQuery(api.problems.getAllProblems, userId ? { userId } : "skip");
  const solved = useQuery(api.problems.solvedNotes, userId ? { userId } : "skip");
  const setStatus = useMutation(api.problems.setProblemStatus);
  const analyze = useAction(api.ai.analyzeProblemResolution);
  const [analyzing, setAnalyzing] = useState(false);
  const [pending, wait] = useState("");
  const [filter, select] = useState<"open" | "resolved">("open");
  const items = issues ?? [];
  const open = items.filter((p) => p.solvedManually !== true).length;
  const visible = items
    .filter((p) => (p.solvedManually === true) === (filter === "resolved"))
    .sort((a, b) => b.lastSeen.localeCompare(a.lastSeen));
  async function update(problemTitle: string, solvedManually: boolean) {
    if (!userId || pending) return;
    wait(problemTitle);
    try {
      await setStatus({ userId, problemTitle, solvedManually });
      toast.success(solvedManually ? "Marked resolved." : "Marked open.");
    } catch {
      toast.error("Couldn’t change the status. Try again.");
    } finally {
      wait("");
    }
  }
  async function review() {
    if (!userId || analyzing) return;
    setAnalyzing(true);
    try {
      const { analyzed } = await analyze({ userId });
      if (analyzed) toast.success("Review complete. Check the suggestions below.");
      else toast.info("No matches in the last 60 reports.");
    } catch {
      toast.error("Couldn’t review your reports. You can still update problems here.");
    } finally {
      setAnalyzing(false);
    }
  }
  return (
    <div className="rq-reflect max-w-3xl mx-auto">
      <PageHeader
        title="Problems"
        eyebrow="Journal"
        action={
          <Link className="rq-text-link min-h-11" href="/reports/daily?prompt=4">
            <Plus />
            Add a problem
          </Link>
        }
      />
      {!issues ? (
        <Skeleton className="h-52 w-full" />
      ) : !items.length ? (
        <section className="rq-first-entry">
          <Puzzle size={24} />
          <h2>What still needs a solution?</h2>
          <p>
            Record the problem and a next step in your daily report. Use the same title to collect ideas
            across reports.
          </p>
          <Link className="rq-text-link min-h-11 mt-3" href="/reports/daily?prompt=4">
            Open daily report
            <ArrowUpRight />
          </Link>
        </section>
      ) : (
        <>
          <Segments
            value={filter}
            label="Problem status"
            onChange={select}
            options={[
              { value: "open", label: "Open (" + open + ")" },
              { value: "resolved", label: "Resolved (" + (items.length - open) + ")" },
            ]}
          />
          {!visible.length && (
            <p role="status" className="text-muted-foreground my-6">
              {filter === "open" ? "No open problems." : "Nothing marked resolved yet."}
            </p>
          )}
          <div className="mt-4 divide-y divide-border">
            {visible.map((p) => (
              <Collapsible.Root key={p.title} className="rq-issue">
                <h2>
                  <Collapsible.Trigger>
                    <span>
                      {p.title}
                      <small>
                        Last on {format(parseISO(p.lastSeen), "MMM d, yyyy")} · {p.occurrences}{" "}
                        {p.occurrences === 1 ? "entry" : "entries"}
                        {p.aiResolved && p.solvedManually === null ? " · Possible resolution" : ""}
                      </small>
                    </span>
                    <ChevronDown size={16} />
                  </Collapsible.Trigger>
                </h2>
                <Collapsible.Panel className="pb-4">
                  <div className="text-sm text-muted-foreground mb-3">
                    {p.solutions.length ? (
                      <>
                        <h3 className="font-medium text-foreground mb-2">Ideas from your reports</h3>
                        <ul className="list-disc ps-5 space-y-2">
                          {p.solutions.map((text) => (
                            <li key={text}>{text}</li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      <p>No solution recorded yet.</p>
                    )}
                    {p.aiEvidence && (
                      <blockquote className="mt-4 border-l-2 pl-4">
                        <strong>AI suggestion</strong>
                        <p>{p.aiEvidence}</p>
                      </blockquote>
                    )}
                  </div>
                  <div className="flex gap-3 sm:gap-5 items-center flex-wrap">
                    <Button
                      variant="secondary"
                      disabled={!!pending}
                      onClick={() => update(p.title, filter === "open")}
                    >
                      {pending === p.title ? "Saving…" : filter === "open" ? "Mark resolved" : "Reopen"}
                    </Button>
                    <Link
                      className="rq-text-link min-h-11"
                      href={"/reports/daily?date=" + p.lastSeen + "&prompt=4"}
                    >
                      Latest report
                      <ArrowUpRight />
                    </Link>
                  </div>
                </Collapsible.Panel>
              </Collapsible.Root>
            ))}
          </div>
          {filter === "open" && open > 0 && (
            <section className="rq-review-option">
              <p>
                Share problems, proposed solutions, resolved items and next steps from your last 60 reports
                with OpenAI. You decide which problems to close.
              </p>
              <Button variant="secondary" disabled={analyzing} onClick={review}>
                {analyzing ? "Reviewing…" : "Review with AI"}
              </Button>
            </section>
          )}
        </>
      )}
      <section className="mt-9">
        <h2>Solutions in your reports</h2>
        {!solved ? (
          <Skeleton className="h-24" />
        ) : solved.length ? (
          <ul className="mt-4 divide-y divide-border">
            {solved.map((item) => (
              <li key={item.date}>
                <Link
                  prefetch={false}
                  className="rq-solution"
                  href={"/reports/daily?date=" + item.date + "&prompt=5"}
                >
                  <span>{format(parseISO(item.date), "MMM d, yyyy")}</span>
                  <span>{item.notes.join("\n")}</span>
                  <ArrowUpRight size={17} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No solutions logged in your last 60 reports.</p>
        )}
        <Link className="rq-text-link mt-4 min-h-11" href="/reports/daily?prompt=5">
          Record a solution
          <ArrowUpRight />
        </Link>
      </section>
      <Link className="rq-text-link min-h-11 mt-7" href="/patterns">
        View patterns
        <ArrowUpRight />
      </Link>
    </div>
  );
}

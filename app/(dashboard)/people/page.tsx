"use client";

import { useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { useToday } from "@/hooks/useReportCalendar";
import { ArrowUpRight, Plus, Search, Users } from "@/components/icons";
import { Input } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { PageHeader } from "@/components/bento/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { Meter } from "@/components/charts/Meter";

const report = (date: string) => "/reports/daily?date=" + date + "&prompt=2";

export default function PeoplePage() {
  const { convexUserId: userId } = useConvexUser();
  const today = useToday();
  const data = useQuery(api.reports.getPeopleInsights, userId ? { userId, today } : "skip");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(8);
  const lower = query.toLowerCase().trim();
  const people = data?.allPeople.filter((p) => p.name.toLowerCase().includes(lower)) ?? [];
  const recent = data?.recentPeople.filter((p) => p.name.toLowerCase().includes(lower)) ?? [];
  return (
    <div className="rq-reflect max-w-3xl mx-auto">
      <PageHeader
        title="People"
        eyebrow="Journal"
        action={
          <Link className="rq-text-link min-h-11" href={report(today)}>
            <Plus />
            Add a person
          </Link>
        }
      />
      {!data ? (
        <Skeleton className="w-full h-64" />
      ) : !data.totalUnique ? (
        <section className="rq-first-entry">
          <Users size={24} />
          <h2>Who did you talk to today?</h2>
          <p>Add a name under People and goals in your daily report. Your notes will appear here.</p>
          <Link className="rq-text-link min-h-11 mt-3" href={report(today)}>
            Open daily report
            <ArrowUpRight />
          </Link>
        </section>
      ) : (
        <>
          <dl className="flex gap-10 sm:gap-16 py-2 mb-5">
            <div>
              <dt className="text-sm text-muted-foreground">This month</dt>
              <dd className="rq-figure">{data.uniqueThisMonth}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">
                In {data.reportCount} {data.reportCount === 1 ? "report" : "reports"}
              </dt>
              <dd className="rq-figure">{data.totalUnique}</dd>
            </div>
          </dl>
          <label className="rq-find">
            <Search />
            <Input
              type="search"
              aria-label="Find a person"
              placeholder="Find a person"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(8);
              }}
            />
          </label>
          <section className="mt-7">
            <h2>Conversations</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Goal connections include only conversations where you chose Yes or No.
            </p>
            {!people.length && (
              <p className="my-5">
                No matching names.{" "}
                <Pressable className="rq-text-link min-h-11" onClick={() => setQuery("")}>
                  Clear search
                </Pressable>
              </p>
            )}
            <ul className="mt-3 divide-y divide-border">
              {people.slice(0, limit).map((p) => (
                <li key={p.name}>
                  <Link prefetch={false} className="rq-person-link" href={report(p.lastSeen)}>
                    <span>
                      <strong>{p.name}</strong>
                      <small>
                        {p.count} {p.count === 1 ? "entry" : "entries"} · Last logged{" "}
                        {format(parseISO(p.lastSeen), "MMM d, yyyy")}
                      </small>
                    </span>
                    {p.goalAlignmentPct !== null ? (
                      <span className="flex flex-col gap-2">
                        <small>
                          {p.goalRelatedCount} of {p.answered} linked to a goal
                        </small>
                        <Meter label={p.name + " · Goal connections"} value={p.goalAlignmentPct} height={4} />
                      </span>
                    ) : (
                      <small>Goal link unanswered</small>
                    )}
                    <ArrowUpRight size={17} />
                  </Link>
                </li>
              ))}
            </ul>
            {people.length > limit && (
              <Pressable className="rq-text-link min-h-11" onClick={() => setLimit((n) => n + 12)}>
                More people
              </Pressable>
            )}
          </section>
          {!!recent.length && (
            <section className="mt-8">
              <h2>Last seven days</h2>
              <ul className="mt-3 divide-y divide-border">
                {recent.map((item, i) => (
                  <li key={item.name + item.date + "-" + i}>
                    <Link href={report(item.date)} prefetch={false} className="rq-person-link">
                      <span>
                        <strong>{item.name}</strong>
                        {item.notes && <small className="line-clamp-3">{item.notes}</small>}
                      </span>
                      <small>{format(parseISO(item.date), "EEE, MMM d")}</small>
                      <ArrowUpRight size={17} />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <Link className="rq-text-link min-h-11 mt-7" href="/patterns">
        View patterns
        <ArrowUpRight />
      </Link>
    </div>
  );
}

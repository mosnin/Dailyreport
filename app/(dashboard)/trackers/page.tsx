"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { Skeleton } from "@/components/ui/skeleton";
import { BentoCard } from "@/components/bento/BentoCard";
import { PageHeader } from "@/components/bento/PageHeader";
import { TrackerCreator } from "@/components/trackers/TrackerCreator";
import { TrackerMark } from "@/components/trackers/TrackerMark";
import { trackerColor, scoreWindow } from "@/lib/trackers";
import { ArrowUpRight, Flame, Plus } from "@/components/icons";

export default function TrackersPage() {
  const router = useRouter();
  const { convexUserId } = useConvexUser();
  const overview = useQuery(api.trackers.getOverview, convexUserId ? { userId: convexUserId } : "skip");
  const trackers = overview?.trackers ?? [];
  const all = useQuery(
    api.trackers.list,
    convexUserId ? { userId: convexUserId, includeArchived: true } : "skip",
  );
  const archived = all?.filter((t) => t.archived) ?? [];
  const [open, setOpen] = useState<boolean>();
  const creating = open ?? all?.length === 0;

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        title="Trackers"
        action={
          <Button
            variant={creating ? "secondary" : "primary"}
            aria-expanded={creating}
            aria-controls="tracker-creator"
            onClick={() => setOpen(!creating)}
          >
            {creating ? (
              "Close"
            ) : (
              <>
                <Plus /> New tracker
              </>
            )}
          </Button>
        }
      />
      <div id="tracker-creator" hidden={!creating}>
        <BentoCard delay={0.02}>
          <h2 className="font-semibold mb-3">Create a tracker</h2>
          {convexUserId && (
            <TrackerCreator
              userId={convexUserId}
              onSaved={(id) => {
                if (id) router.push("/trackers/" + encodeURIComponent(id));
              }}
            />
          )}
        </BentoCard>
      </div>
      {!!trackers.length && (
        <div className="rq-section-head">
          <h2 className="rq-h2">Active · {trackers.length}</h2>
          <Link className="rq-text-link min-h-11" href="/log">
            Log trackers <ArrowUpRight />
          </Link>
        </div>
      )}

      {overview === undefined ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-3xl" />
          ))}
        </div>
      ) : trackers.length > 0 ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {trackers.map((t, i) => {
            const color = trackerColor(t.color);
            return (
              <BentoCard
                key={t._id}
                href={`/trackers/${t._id}`}
                className="flex flex-col gap-3"
                delay={0.04 + i * 0.03}
              >
                <div className="flex items-center justify-between">
                  <TrackerMark name={t.name} color={t.color} size={40} />
                  {!t.needsData && t.trend !== 0 && (
                    <span
                      className={`text-xs font-medium ${t.trend > 0 ? "text-primary" : "text-neutral-300"}`}
                    >
                      {t.trend > 0 ? "+" : ""}
                      {t.trend}<span className="sr-only"> {Math.abs(t.trend) === 1 ? "point" : "points"} compared with the previous period</span>
                    </span>
                  )}
                </div>
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold numeral">{t.needsData ? "—" : t.score}</span>
                    {!t.needsData && <span className="text-xs text-muted-foreground">/ 100</span>}
                  </div>
                  <p className="text-sm font-medium mt-0.5 truncate">{t.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <p className="text-xs text-muted-foreground">
                      {t.needsData ? (t.lastEntry ? "No recent score" : "No entries") : scoreWindow(t.cadence)}
                    </p>
                    {t.streak > 1 && (
                      <span className="flex items-center gap-0.5 text-xs text-muted-foreground numeral">
                        <Flame className="h-3 w-3" style={{ color }} />
                        {t.streak}<span className="sr-only">-{t.cadence === "weekly" ? "week" : "day"} streak</span>
                      </span>
                    )}
                  </div>
                </div>
              </BentoCard>
            );
          })}
        </div>
      ) : (
        !creating &&
        !archived.length && (
          <p className="text-muted-foreground text-sm">Create a tracker to log your first entry.</p>
        )
      )}
      {archived.length > 0 && (
        <details className="rq-archive">
          <DisclosureTitle>Archived · {archived.length}</DisclosureTitle>
          {archived.map((t) => (
            <Link key={t._id} prefetch={false} className="rq-archived-link" href={"/trackers/" + t._id}>
              <TrackerMark name={t.name} color={t.color} size={30} />
              <span>{t.name}</span>
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </details>
      )}
    </div>
  );
}

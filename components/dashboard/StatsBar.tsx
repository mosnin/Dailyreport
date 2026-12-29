"use client";

import { useQuery } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Skeleton } from "@/components/ui/skeleton";
import { Flame, BarChart3, CalendarDays } from "@/components/icons";

export function StatsBar({ userId, compact = false }: { userId: Id<"users">; compact?: boolean }) {
  const stats = useQuery(api.users.getStats, { userId });

  if (!stats) {
    if (compact) {
      return (
        <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center justify-between">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-5 w-10" />
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="rounded-2xl border border-border bg-card p-4">
            <Skeleton className="h-4 w-20 mb-2" />
            <Skeleton className="h-8 w-12" />
          </div>
        ))}
      </div>
    );
  }

  if (compact) {
    return (
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <CompactRow
          icon={Flame}
          label="Current streak"
          value={`${stats.streak}d`}
          color="text-neutral-300"
          bg="bg-neutral-300/10"
        />
        <CompactRow
          icon={BarChart3}
          label="Daily accuracy"
          value={`${stats.dailyAccuracy}%`}
          color="text-primary"
          bg="bg-primary/10"
        />
        <CompactRow
          icon={CalendarDays}
          label="Weekly accuracy"
          value={`${stats.weeklyAccuracy}%`}
          color="text-primary"
          bg="bg-primary/10"
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <StatCard
        icon={Flame}
        label="Current streak"
        value={`${stats.streak}d`}
        color="text-neutral-300"
        bg="bg-neutral-300/10"
      />
      <StatCard
        icon={BarChart3}
        label="Daily accuracy"
        value={`${stats.dailyAccuracy}%`}
        color="text-primary"
        bg="bg-primary/10"
      />
      <StatCard
        icon={CalendarDays}
        label="Weekly accuracy"
        value={`${stats.weeklyAccuracy}%`}
        color="text-primary"
        bg="bg-primary/10"
      />
    </div>
  );
}

function CompactRow({
  icon: Icon,
  label,
  value,
  color,
  bg,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color: string;
  bg: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className={`w-7 h-7 rounded-lg ${bg} flex items-center justify-center shrink-0`}>
        <Icon className={`w-3.5 h-3.5 ${color}`} />
      </div>
      <span className="flex-1 text-xs text-muted-foreground">{label}</span>
      <span className={`text-sm font-bold tabular-nums ${color}`}>{value}</span>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
  bg,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color: string;
  bg: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 flex items-center gap-4">
      <div className={`w-11 h-11 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <div>
        <div className="text-xs font-medium text-muted-foreground">{label}</div>
        <div className="text-2xl font-bold leading-tight">{value}</div>
      </div>
    </div>
  );
}

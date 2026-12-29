"use client";

import { PageHeader } from "@/components/bento/PageHeader";
import { ProgressDashboard } from "@/components/insights/ProgressDashboard";
import { ReportConversation } from "@/components/insights/ReportConversation";
import { Skeleton } from "@/components/ui/skeleton";
import { useConvexUser } from "@/hooks/useConvexUser";

export default function InsightsPage() {
  const { convexUserId } = useConvexUser();
  return <div className="max-w-2xl mx-auto space-y-6">
    <PageHeader title="Insights" />
    {!convexUserId ? <Skeleton className="h-64 w-full" /> : <>
      <ProgressDashboard userId={convexUserId} />
      <ReportConversation key={convexUserId} recent />
    </>}
  </div>;
}

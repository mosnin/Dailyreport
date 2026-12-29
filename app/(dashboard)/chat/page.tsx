"use client";

import { PageHeader } from "@/components/bento/PageHeader";
import { ReportConversation } from "@/components/insights/ReportConversation";
import { useConvexUser } from "@/hooks/useConvexUser";
import { Skeleton } from "@/components/ui/skeleton";

export default function ChatPage() {
  const { convexUserId } = useConvexUser();
  return <div className="max-w-2xl mx-auto space-y-6">
    <PageHeader title="Ask Reports" />
    {convexUserId ? <ReportConversation key={convexUserId} /> : <Skeleton className="h-64 w-full" />}
  </div>;
}

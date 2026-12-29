"use client";

import { useConvexUser } from "@/hooks/useConvexUser";
import { PageHeader } from "@/components/bento/PageHeader";
import { EnergyPanel } from "@/components/insights/EnergyPanel";
import { Skeleton } from "@/components/ui/skeleton";

export default function EnergyPage() {
  const {convexUserId} = useConvexUser();
  return <div className="max-w-3xl mx-auto">
    <PageHeader title="Energy" />
    {convexUserId ? <EnergyPanel userId={convexUserId} /> : <Skeleton className="h-48" />}
  </div>;
}

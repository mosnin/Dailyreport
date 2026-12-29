"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/notifications";
import { useEffect, useRef } from "react";
import { useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { DreamsClient } from "./DreamsClient";

export function DreamsWrapper() {
  const { convexUserId, convexUser, isLoading } = useConvexUser();
  const migrate = useMutation(api.users.migrateLifelongGoals);
  const migrated = useRef<string | null>(null);

  useEffect(() => {
    if (!convexUserId || !convexUser) return;
    if (convexUser.lifelongMigrated) return;
    if (migrated.current === convexUserId) return;
    migrated.current = convexUserId;
    migrate({ userId: convexUserId }).catch(() => {
      if (migrated.current !== convexUserId) return;
      migrated.current = null;
      toast.error("We couldn’t bring in your earlier goals. Reload to try again.");
    });
  }, [convexUserId, convexUser, migrate]);

  if (isLoading || !convexUserId) {
    return <Skeleton className="h-48 w-full" />;
  }

  return <DreamsClient key={convexUserId} userId={convexUserId} />;
}

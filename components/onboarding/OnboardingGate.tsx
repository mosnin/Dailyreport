"use client";

import { Pressable } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { useConvexUser } from "@/hooks/useConvexUser";
import { BentoCard } from "@/components/bento/BentoCard";

function Opening({ error }: { error: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const wait = window.setTimeout(() => setSlow(true), 12000);
    return () => window.clearTimeout(wait);
  }, []);
  return (
    <main className="min-h-dvh grid place-items-center p-5">
      {error || slow ? (
        <div className="max-w-md">
          <BentoCard>
            <h1 className="text-xl font-semibold tracking-tight">Reports is taking longer to open</h1>
            <p className="mt-2 text-sm text-muted-foreground" role="status">
              We couldn’t load your profile yet. Check your connection or open Learn separately.
            </p>
            <div className="mt-5 flex items-center gap-5">
              <Pressable className="q-action" onClick={() => window.location.reload()}>
                Try again
              </Pressable>
              <a className="q-link" href="/learn">
                Open Learn
              </a>
            </div>
          </BentoCard>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground" role="status">
          Opening your workspace…
        </p>
      )}
    </main>
  );
}

// Do not show another account's page while Better Auth and Convex are reconnecting.
export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const { convexUser, account, isLoading, isAuthenticated, createError } = useConvexUser();
  const setZone = useMutation(api.users.updateTimezone);
  const userId = convexUser?._id;
  const zone = convexUser?.timezone;
  useEffect(() => {
    if (userId && !zone) {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (timezone) void setZone({ userId, timezone, ifMissing: true }).catch(() => {});
    }
  }, [userId, zone, setZone]);
  if (isLoading || !isAuthenticated || !convexUser || convexUser.authId !== account?.id)
    return <Opening error={Boolean(createError)} />;
  return <>{children}</>;
}

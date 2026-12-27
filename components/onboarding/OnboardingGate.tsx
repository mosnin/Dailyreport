"use client";

import { useEffect, useState } from "react";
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
              <button className="q-action" onClick={() => window.location.reload()}>
                Try again
              </button>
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

// Do not show another account's page while Clerk and Convex are reconnecting.
export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const { convexUser, clerkUser, isLoading, isAuthenticated, createError } = useConvexUser();
  if (isLoading || !isAuthenticated || !convexUser || convexUser.clerkId !== clerkUser?.id)
    return <Opening error={Boolean(createError)} />;
  return <>{children}</>;
}

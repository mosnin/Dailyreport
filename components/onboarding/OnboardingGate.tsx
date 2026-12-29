"use client";

import { usePathname } from "next/navigation";
import { Pressable } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { CalendarProvider } from "@/hooks/useReportCalendar";
import { useConvexUser } from "@/hooks/useConvexUser";
import { LaunchScreen } from "@/components/LaunchScreen";
import { BentoCard } from "@/components/bento/BentoCard";

function Opening({ error }: { error: boolean }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const wait = window.setTimeout(() => setSlow(true), 12000);
    return () => window.clearTimeout(wait);
  }, []);
  if (!error && !slow) return <LaunchScreen />;
  return (
    <main className="min-h-dvh grid place-items-center p-5">
      <div className="max-w-md">
        <BentoCard>
          <h1 className="text-xl font-semibold tracking-tight">{error ? "We couldn’t open your reports" : "Reports is taking longer to open"}</h1>
          <p className="mt-2 text-sm text-muted-foreground" role="status">
            Check your connection and try again.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <Pressable className="q-action" onClick={() => window.location.reload()}>
              Try again
            </Pressable>
            <a className="q-link" href="/learn">Open Applied IQ</a>
          </div>
        </BentoCard>
      </div>
    </main>
  );
}

// Do not show another account's page while Better Auth and Convex are reconnecting.
export function OnboardingGate({ children, initialZone, initialDay }: {
  children: React.ReactNode;
  initialZone?: string;
  initialDay: string;
}) {
  const learning = usePathname() === "/learn";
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
  // Applied IQ has its own data service. The shared authenticated layout
  // and AccountBoundary still protect it if the report store is offline.
  if (!learning && (isLoading || !isAuthenticated || !convexUser || convexUser.authId !== account?.id))
    return <><title>Reports</title><Opening error={Boolean(createError)} /></>;
  return (
    <CalendarProvider initialDay={initialDay} preference={zone ?? initialZone}>
      {children}
    </CalendarProvider>
  );
}

import { cache } from "react";
import { ReportsProvider } from "@/components/ReportsProvider";
import { AccountBoundary } from "@/components/AccountBoundary";
import { dayInZone, reportZone } from "@/lib/progress";
import { requireAccount } from "@/lib/auth-server";
import { ReportBar } from "@/components/layout/ReportBar";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { CommandPalette } from "@/components/CommandPalette";
import { KeyboardNavMount } from "@/components/layout/KeyboardNavMount";

// One React title in the workspace follows both routes and Applied IQ hash views.
export const metadata = { title: null, robots: { index: false, follow: false } };

// Keep the initial calendar date stable across server render retries.
const requestTime = cache(() => Date.now());

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { authId, token, user } = await requireAccount();
  const initialDay = dayInZone(requestTime(), reportZone(user.timezone));
  return (
    <AccountBoundary account={authId}>
      <ReportsProvider token={token} account={authId}>
        <OnboardingGate initialZone={user.timezone} initialDay={initialDay}>
          <ReportBar>{children}</ReportBar>
          <CommandPalette />
          <KeyboardNavMount />
        </OnboardingGate>
      </ReportsProvider>
    </AccountBoundary>
  );
}

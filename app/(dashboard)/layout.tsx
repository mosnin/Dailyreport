import { ReportsProvider } from "@/components/ReportsProvider";
import { AccountBoundary } from "@/components/AccountBoundary";
import { requireAccount } from "@/lib/auth-server";
import { ReportBar } from "@/components/layout/ReportBar";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { CommandPalette } from "@/components/CommandPalette";
import { KeyboardNavMount } from "@/components/layout/KeyboardNavMount";
import { PWAInstallBanner } from "@/components/PWAInstallBanner";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { authId, token } = await requireAccount();
  return (
    <AccountBoundary account={authId}>
      <ReportsProvider token={token} account={authId}>
        <OnboardingGate>
          <ReportBar>
            <main className="rq-page">
              <div className="rq-width">{children}</div>
            </main>
          </ReportBar>
          <CommandPalette />
          <KeyboardNavMount />
          <PWAInstallBanner />
        </OnboardingGate>
      </ReportsProvider>
    </AccountBoundary>
  );
}

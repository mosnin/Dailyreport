import { ClerkProvider } from "@clerk/nextjs";
import { ConvexWithClerkProvider } from "@/components/ConvexWithClerkProvider";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { ReportBar } from "@/components/layout/ReportBar";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { CommandPalette } from "@/components/CommandPalette";
import { KeyboardNavMount } from "@/components/layout/KeyboardNavMount";
import { PWAInstallBanner } from "@/components/PWAInstallBanner";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  return (
    <ClerkProvider>
      <ConvexWithClerkProvider>
        <OnboardingGate>
          <div className="reportsApp">
            <ReportBar />
            <main className="px-4 pb-14 md:px-8 pt-4 md:pt-7">
              <div className="mx-auto w-full max-w-6xl">{children}</div>
            </main>
          </div>
          <CommandPalette />
          <KeyboardNavMount />
          <PWAInstallBanner />
        </OnboardingGate>
      </ConvexWithClerkProvider>
    </ClerkProvider>
  );
}

import { createRoot } from "react-dom/client";
import { Toaster } from "sonner";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { ReportBar } from "@/components/layout/ReportBar";
import Daily from "@/app/(dashboard)/reports/daily/page";
import Calendar from "@/app/(dashboard)/calendar/page";
import Today from "@/app/(dashboard)/today/page";
import Weekly from "@/app/(dashboard)/reports/weekly/page";
const Page = { "/today": Today, "/calendar": Calendar, "/reports/daily": Daily, "/reports/weekly": Weekly }[
  location.pathname
];
createRoot(document.getElementById("root")).render(
  <>
    <OnboardingGate>
      <div className="reportsApp">
        <ReportBar />
        <main className="px-4 pb-14 md:px-8 pt-4 md:pt-7">
          <div className="mx-auto w-full max-w-6xl">
            <Page />
          </div>
        </main>
      </div>
    </OnboardingGate>
    <Toaster theme="dark" />
  </>,
);

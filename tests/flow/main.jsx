import { createRoot } from "react-dom/client";
import { Toaster } from "@/components/ui/notifications";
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
      <ReportBar>
        <main className="rq-page">
          <div className="rq-width">
            <Page />
          </div>
        </main>
      </ReportBar>
    </OnboardingGate>
    <Toaster />
  </>,
);

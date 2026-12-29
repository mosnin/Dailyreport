import { createRoot } from "react-dom/client";
import { Toaster } from "@/components/ui/notifications";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { ReportBar } from "@/components/layout/ReportBar";
import Daily from "@/app/(dashboard)/reports/daily/page";
import Calendar from "@/app/(dashboard)/calendar/page";
import Today from "@/app/(dashboard)/today/page";
import StudyLog from "@/app/(dashboard)/reports/education/page";
import Weekly from "@/app/(dashboard)/reports/weekly/page";
const Page = {
  "/today": Today,
  "/calendar": Calendar,
  "/reports/daily": Daily,
  "/reports/weekly": Weekly,
  "/reports/education": StudyLog,
}[location.pathname];
createRoot(document.getElementById("root")).render(
  <>
    <OnboardingGate initialDay={new Date().toISOString().slice(0,10)}>
      <ReportBar>
        <Page />
      </ReportBar>
    </OnboardingGate>
    <Toaster />
  </>,
);

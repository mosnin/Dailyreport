import { billingOptions } from "@/lib/billing";
import Settings from "./Settings";

export const metadata = { title: "Settings · Reports", robots: { index: false } };

export default function SettingsPage() {
  return <Settings {...billingOptions()} />;
}

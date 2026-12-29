import { billingOptions } from "@/lib/billing";
import Settings from "./Settings";

export default function SettingsPage() {
  return <Settings {...billingOptions()} />;
}

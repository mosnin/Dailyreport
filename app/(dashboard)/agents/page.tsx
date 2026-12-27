import Connections from "./Connections";
import "./agents.css";

export const metadata = { title: "Agent connections · Reports", robots: { index: false } };

export default function AgentsPage() {
  return <Connections learningEnabled={!!process.env.APPLIED_ISSUER_KEY} />;
}

import Connections from "./Connections";
import "./agents.css";

export default function AgentsPage() {
  const url = new URL("/mcp", process.env.SITE_URL || "https://www.reports.quest").href;
  return <Connections url={url} learningEnabled={!!process.env.APPLIED_ISSUER_KEY} />;
}

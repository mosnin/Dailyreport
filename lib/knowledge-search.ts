import { replay } from "../components/university/lib/model.mjs";
import { collectText, finder } from "./find";
import { dayInZone } from "./progress";

type Node = { id: string; parent?: string; title: string; context?: string; rubric?: string };
type Attempt = {
  at: number;
  node: string;
  review?: string;
  task: string;
  evidence: string;
  feedback?: string;
  comment?: string;
};

export function searchKnowledge(record: unknown, query: string, zone: string) {
  if (!record || typeof record !== "object" || !("events" in record) || !Array.isArray(record.events))
    throw Error("Invalid learning record");
  const { nodes, attempts } = replay(record.events) as { nodes: Node[]; attempts: Attempt[] };
  const { consider, hits } = finder(query);
  const index = new Map(nodes.map((n) => [n.id, n]));
  const link = (id: string) => "/learn?topic=" + encodeURIComponent(id) + "#pages";
  for (const n of nodes) {
    const subject = n.parent ? index.get(n.parent)?.title : "";
    consider("page", n.title, link(n.id), collectText([n.context, n.rubric, subject]));
  }
  for (const a of attempts) {
    const n = index.get(a.node);
    if (!n || !Number.isFinite(a.at) || a.review === "reject") continue;
    consider(
      "evidence",
      n.title,
      link(n.id),
      collectText([a.task, a.evidence, a.feedback, a.comment]),
      dayInZone(a.at, zone),
    );
  }
  return hits;
}

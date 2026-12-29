// Match the Applied IQ agent contract. Owner-only preferences and review
// decisions are deliberately absent, including on a management connection.
import { z } from "zod";
import { methods } from "../components/university/lib/model.mjs";
import type { Permissions } from "./agent-tools";

const revision = z.int().nonnegative().describe("Current revision from get_workspace. Refresh on conflict.");
const node = z.uuid().describe("Curriculum node ID.");
const line = z.string().trim().min(1).max(100);
const context = z.string().trim().min(1).max(2400);
const base = { title: line, context };
const objective = z.strictObject({ ...base, rubric: context });
const subsystem = z.strictObject({ ...base, objectives: z.array(objective).min(1).max(30) });
const system = z.strictObject({ ...base, subsystems: z.array(subsystem).min(1).max(30) });
const phase = z.strictObject({ ...base, systems: z.array(system).min(1).max(30) });
const field = z.strictObject({ ...base, phases: z.array(phase).min(1).max(30) });
const rating = z.int().min(0).max(4);

export function curriculumTools(scope: Permissions["curriculum"]) {
  const tools: Record<string, [string, z.ZodObject]> = {};
  if (scope === "off") return tools;
  tools.get_workspace = ["Read Applied IQ field IDs, revision, mastery and assessment counts.", z.strictObject({})];
  tools.get_profile = ["Read learning goals and preferences.", z.strictObject({})];
  tools.get_curriculum = ["Read a curriculum page, its descendants, pass criteria, prerequisites and Mermaid diagram.", z.strictObject({ node })];
  tools.get_telemetry = ["Find gaps, due objectives and weekly learning trends.", z.strictObject({ node: node.optional() })];
  tools.get_evidence = ["Read attempts and reviews in a subtree.", z.strictObject({ node })];
  tools.get_transitions = ["Compare study methods used after unsuccessful attempts across all curricula.", z.strictObject({})];
  tools.get_record = ["Export the full signed learning record, including earlier versions and assessment evidence.", z.strictObject({})];
  if (scope === "read") return tools;
  tools.record_assessment = [
    "With the learner’s approval, record one observed attempt on an objective. Score only the work provided. Mark transfer only for a new situation. The server calculates mastery.",
    z.strictObject({
      revision, node, task: context, evidence: context, feedback: context, method: z.enum(methods),
      support: z.enum(["Independent", "Prompted", "Guided"]),
      scores: z.strictObject({ mechanism: rating, reasoning: rating, application: rating, limits: rating }),
      transfer: z.boolean(),
    }),
  ];
  if (scope === "assess") return tools;
  tools.create_curriculum = ["Add one field with phases, systems, subsystems and assessable objectives.", z.strictObject({ revision, field })];
  tools.extend_curriculum = ["Append one child subtree to a curriculum node.", z.strictObject({
    revision, parent: node, child: z.union([phase, system, subsystem, objective]),
  })];
  tools.edit_context = ["Edit page text. A title can change only before the first recorded attempt. Pass criteria stay fixed.", z.strictObject({ revision, node, ...base })];
  tools.connect_nodes = ["Link related nodes or declare prerequisite objectives.", z.strictObject({
    revision, from: node, to: node, type: z.enum(["requires", "related"]),
  })];
  return tools;
}

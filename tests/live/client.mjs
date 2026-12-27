// Only the disposable, localhost-only browser fixture sends input to this client.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const { url, token, date, mode, learn } = JSON.parse(readFileSync(0, "utf8"));
const endpoint = new URL("/mcp", url);
assert.ok(["localhost", "127.0.0.1"].includes(endpoint.hostname));
const authorization = "Bearer " + token;
if (mode === "revoked") {
  const response = await fetch(endpoint, { method: "POST", headers: { authorization } });
  assert.equal(response.status, 401);
  process.exit(0);
}

const client = new Client({ name: "reports-test", version: "1.0" });
const transport = new StreamableHTTPClientTransport(endpoint, { requestInit: { headers: { authorization } } });
await client.connect(transport);
async function tool(name, args = {}, expectError = false) {
  const result = await client.callTool({ name, arguments: args });
  assert.equal(!!result.isError, expectError, name + " " + (result.isError ? result.content[0].text : ""));
  return expectError ? null : JSON.parse(result.content[0].text);
}
const { tools } = await client.listTools();
const names = tools.map(t => t.name);
const { prompts } = await client.listPrompts();
const expectedPrompts = ["daily_check_in"];
if (mode !== "read") {
  expectedPrompts.push("progress_review", "study_log_review");
  if (learn) expectedPrompts.push("study_review");
}
assert.deepEqual(prompts.map(p => p.name).sort(), expectedPrompts.sort());
for (const name of expectedPrompts) {
  assert.ok((await client.getPrompt({ name })).messages[0].content.text);
}
assert.match((await client.getPrompt({ name: "daily_check_in" })).messages[0].content.text, /report/i);
const day = await tool("get_daily_report", { date });
if (mode === "read") {
  assert.deepEqual(names.sort(), ["get_daily_report", "list_daily_reports"]);
  assert.equal(day.responses.dayActivity, "Updated by an agent");
  const desktop = new Client({ name: "reports-desktop", version: "1" });
  const stdio = new StdioClientTransport({
    command: process.execPath, args: ["public/reports-mcp.mjs"],
    env: { REPORTS_MCP_TOKEN: token, REPORTS_MCP_URL: endpoint.href }, stderr: "ignore",
  });
  await desktop.connect(stdio);
  try {
    const exposed = await desktop.listTools();
    assert.deepEqual(exposed.tools.map(t => t.name).sort(), names);
    const saved = await desktop.callTool({ name: "get_daily_report", arguments: { date } });
    assert.deepEqual(JSON.parse(saved.content[0].text), day);
  } finally {
    await desktop.close();
  }
  await tool("save_daily_report", { date, dayActivity: "Disallowed", tomorrowPlan: "Disallowed" }, true);
  await tool("get_progress", {}, true);
} else {
  assert.equal(day.responses.dayActivity, "Saved from the browser");
  assert.equal(day.responses.tomorrowPlan, "Repeat the trial");
  const revised = { date, dayActivity: "Updated by an agent", tomorrowPlan: "Review the evidence" };
  await tool("save_daily_report", revised, true);
  await tool("save_daily_report", { ...revised, expectedSubmittedAt: day.submittedAt });
  const range = { from: date, to: date };
  assert.equal((await tool("list_daily_reports", range))[0].tomorrowPlan, revised.tomorrowPlan);
  await tool("get_daily_report", { date: "2026-02-30" }, true);
  await tool("get_daily_report", { date, userId: "not-a-parameter" }, true);
  const { trackerId } = await tool("create_tracker", { name: "Model practice", cadence: "daily", target: 40, unit: "min" });
  assert.equal((await tool("list_trackers"))[0].trackerId, trackerId);
  await tool("log_tracker", { date, trackerId, values: { value: true } }, true);
  assert.equal((await tool("log_tracker", { date, trackerId, values: { value: 30 } })).score, 75);
  assert.equal((await tool("get_tracker_entries", { ...range, trackerId }))[0].score, 75);
  const progress = await tool("get_progress");
  assert.equal(progress.asOf, date);
  assert.equal(progress.composite, 75);
  assert.equal(progress.trackers[0].streak, 1);
  const study = { date, skill: "Control systems", minutes: 30, whatLearned: "Feedback has a delay." };
  await tool("log_study_session", study);
  assert.equal((await tool("log_study_session", study)).unchanged, true);
  assert.equal((await tool("get_study_log", range)).totalMinutes, 30);
  if (learn) {
    assert.ok(!names.includes("review_evidence") && !names.includes("set_profile"));
    assert.equal((await tool("get_workspace")).attempts, 0);
    const objective = { title: "Predict the delay", context: "Use a thermostat.", rubric: "Explain the control mechanism." };
    const subsystem = { title: "Sensor", context: "Measure temperature.", objectives: [objective] };
    const system = { title: "Heating", context: "Control the heater.", subsystems: [subsystem] };
    const phase = { title: "Control", context: "Identify the signals.", systems: [system] };
    const field = { title: "Systems thinking", context: "Model a feedback loop.", phases: [phase] };
    const created = await tool("create_curriculum", { revision: 0, field });
    const workspace = await tool("get_workspace");
    assert.equal(workspace.objectives, 1);
    const graph = await tool("get_curriculum", { node: workspace.fields[0].id });
    const node = graph.nodes.find(n => n.type === "objective").id;
    const assessment = await tool("record_assessment", {
      revision: created.revision, node, method: "Project", task: "Explain the control loop.",
      support: "Independent", transfer: false, evidence: "Identified the measured signal and the delay.",
      feedback: "Next test a new setting.", scores: { mechanism: 3, reasoning: 4, application: 3, limits: 3 },
    });
    assert.match(assessment.entry.actor, /Reports QA/);
    assert.equal((await tool("get_evidence", { node })).attempts.length, 1);
    assert.equal((await tool("get_telemetry")).revision, 2);
    assert.equal((await tool("get_workspace")).attempts, 1);
    assert.equal((await tool("get_progress")).composite, 75);
  }
  process.stdout.write(JSON.stringify({ trackerId, tools: names.length }));
}
await client.close();

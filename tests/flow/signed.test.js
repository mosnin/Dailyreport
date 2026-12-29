import { it, expect, vi } from "vitest";
import { convexTest } from "convex-test";
import { build } from "esbuild";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { accountFactory } from "../identity";
import { api } from "../../convex/_generated/api";
import schema from "../../convex/schema";

const modules = import.meta.glob("../../convex/**/*.*s");
const queries = [
  "users:current",
  "users:getStats",
  "affirmations:getTodaySession",
  "visualizations:getForDate",
  "reports:getDailyReport",
  "reports:getWeeklyReport",
  "reports:reviewContext",
  "reports:getCalendarData",
  "education:getForDate",
  "education:getRecent",
  "education:getSkillSummary",
  "education:session",
  "goals:forLinks",
  "growth:list",
  "integrations:getUserIntegrations",
  "trackers:getOverview",
  "trackers:getSeries",
  "trackers:getTodayChecklist",
  "rituals:list",
  "rituals:getCalendarData",
  "rituals:getLog",
  "aiInternal:getDailyBriefPublic",
  "trackerAI:getCoachInsight",
  "aiInternal:getWeekDraftPublic",
];
const mutations = ["users:updateTimezone", "reports:submitDaily", "reports:submitWeekly", "rituals:toggle", "education:log"];

it("saves through the report UI and reopens the same journal across independent browser sessions", async () => {
  const store = convexTest(schema, modules);
  const { owner, claims } = await accountFactory(store)("learner@example.test", "Test Learner");
  const client = resolve("tests/flow/client.jsx");
  const { outputFiles } = await build({
    entryPoints: ["tests/flow/main.jsx"],
    write: false,
    bundle: true,
    outdir: "virtual",
    jsx: "automatic",
    alias: {
      "@": process.cwd(),
      "next/link": client,
      "next/navigation": client,
      "@/lib/auth-client": client,
      "convex/react": client,
      "@/lib/report-hooks": client,
    },
    define: { "process.env.NODE_ENV": '"production"', TEST_SUBJECT: JSON.stringify(claims.subject) },
  });
  const files = new Map([["/client.js", outputFiles.find((f) => f.path.endsWith(".js")).contents]]);
  const styles = [];
  for (const dir of ["chunks", "media"]) {
    const source = ".next/static/" + dir;
    for (const name of readdirSync(source)) {
      if (!/\.(css|woff2)$/.test(name)) continue;
      const url = "/_next/static/" + dir + "/" + name;
      files.set(url, readFileSync(source + "/" + name));
      if (name.endsWith(".css")) styles.push('<link href="' + url + '" rel="stylesheet">');
    }
  }
  const html =
    '<!doctype html><html class="dark" lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"/>' +
    styles.join("") +
    '</head><body class="min-h-full bg-background text-foreground"><div id="root"></div><script src="/client.js"></script></body></html>';
  // Disable timers used by the Convex scheduler. No jobs, outbound messages
  // or external services run during these tests.
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  await owner.mutation(api.users.ensure, {});
  const issues = [];
  const server = createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (path === "/api/learning/summary") {
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({ fields: [] }));
    }
    if (files.has(path)) {
      res.setHeader(
        "Content-Type",
        path.endsWith(".css") ? "text/css" : path.endsWith(".js") ? "application/javascript" : "font/woff2",
      );
      return res.end(files.get(path));
    }
    if (["/reports/daily", "/reports/weekly", "/reports/education", "/calendar", "/today"].includes(path)) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.end(html);
    }
    if (
      path != "/fixture" ||
      req.method !== "POST" ||
      req.headers.origin !== "http://127.0.0.1:" + server.address().port
    ) {
      res.statusCode = 404;
      return res.end();
    }
    try {
      let body = "";
      for await (const chunk of req) body += chunk;
      const { method, name, args } = JSON.parse(body);
      if (!(method === "query" ? queries : method === "mutation" ? mutations : []).includes(name))
        throw Error("Unknown " + method + " " + name);
      const [group, key] = name.split(":");
      const result = await owner[method](api[group][key], args);
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(result ?? null));
    } catch (e) {
      issues.push(e.message);
      console.error(e.message);
      res.statusCode = 500;
      res.end();
    }
  });
  try {
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    const { stdout } = await promisify(execFile)("python", [
      "tests/flow/verify.py",
      "http://127.0.0.1:" + server.address().port,
    ]);
    console.log(stdout);
    expect(issues).toEqual([]);
    const days = await store.run((ctx) => ctx.db.query("dailyReports").collect());
    const weeks = await store.run((ctx) => ctx.db.query("weeklyReports").collect());
    const study = await store.run((ctx) => ctx.db.query("educationLogs").collect());
    expect(study).toHaveLength(1);
    expect(study[0]).toMatchObject({ skill: "Research design", minutes: 25, mastery: 5 });
    expect(weeks).toHaveLength(1);
    expect(weeks[0].responses.nextWeekPlan).toBe("Gather a second data set");
    expect(days).toHaveLength(2);
    expect(days.map((day) => day.responses.dayActivity)).toContain("Edited via calendar");
  } finally {
    server.closeAllConnections();
    server.close();
    vi.clearAllTimers();
    vi.useRealTimers();
  }
}, 180000);

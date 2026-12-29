// These use two disposable Better Auth identities, the real Convex functions,
// and the same MCP SDK used by a Streamable HTTP client. No external network.
import { createHash, createHmac, randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { accountFactory } from "./identity";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";
import { createReportsServer, serveMcp } from "../lib/mcp";

const modules = import.meta.glob("../convex/**/*.*s");
const date = "2026-07-12";
const range = { from: date, to: date };
const off = { reports: "off", trackers: "off", study: "off", curriculum: "off" };
const all = { ...off, reports: "write", trackers: "write", study: "write" };

async function fixture() {
  const store = convexTest(schema, modules);
  const register = accountFactory(store);
  const account = await register("user@example.test", "Learner");
  const peer = await register("peer@example.test", "Other");
  const userId = (await account.ensure())._id;
  const peerId = (await peer.ensure())._id;
  const owner = account.owner;
  async function grant(access = all, who = owner) {
    const token = "rq_" + randomBytes(32).toString("base64url");
    const digest = createHash("sha256").update(token).digest("hex");
    const id = await who.mutation(api.agentKeys.issue, { label: "Journal", access, digest });
    async function invoke(name, args = {}) {
      const result = await store.mutation(internal.agentKeys.invoke, { digest, body: JSON.stringify({ name, args }) });
      expect(result.status).toBe(200);
      return result.data;
    }
    const headers = { Authorization: "Bearer " + token };
    return { id, invoke, headers, token, digest };
  }
  return { store, owner, other: peer.owner, userId, peerId, grant };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse(date + "T12:00:00Z"));
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Agent connections", () => {
  it("lists just the owner's labels, scopes and dates and enforces expiry and revocation", async () => {
    const { store, owner, other, grant } = await fixture();
    await expect(grant(off)).rejects.toThrow();
    const { id, token, digest, headers } = await grant({ ...off, reports: "read" });
    const [info] = await owner.query(api.agentKeys.list);
    expect(info._id).toBe(id);
    expect(JSON.stringify(info)).not.toContain(digest);
    expect(JSON.stringify(info)).not.toContain(token);
    expect(await other.query(api.agentKeys.list)).toEqual([]);
    expect(await store.query(api.agentKeys.list)).toEqual([]);
    await expect(other.mutation(api.agentKeys.revoke, { id })).rejects.toThrow();
    expect((await store.fetch("/agent")).status).toBe(401);
    expect((await store.fetch("/agent", { headers })).status).toBe(200);
    expect((await owner.query(api.agentKeys.list))[0].lastUsedAt).toBe(Date.now());
    expect((await store.fetch("/agent", { headers, method: "POST", body: "?" })).status).toBe(400);
    for (const call of [
      { name: "save_daily_report", args: { date, dayActivity: "A", tomorrowPlan: "B" } },
      { name: "list_trackers", args: {} },
      { name: "get_daily_report", args: { date: "2026-02-29" } },
      { name: "get_daily_report", args: { date, userId: "client cannot choose" } },
      { name: "list_daily_reports", args: { from: "2026-05-12", to: date } },
      { name: "list_daily_reports", args: { from: "2026-07-13", to: date } },
    ]) {
      const response = await store.fetch("/agent", { headers, method: "POST", body: JSON.stringify(call) });
      expect(response.status).toBe(403);
    }
    await owner.mutation(api.agentKeys.revoke, { id });
    expect((await store.fetch("/agent", { headers })).status).toBe(401);
    const next = await grant();
    vi.setSystemTime(Date.now() + 90 * 86400000);
    expect((await store.fetch("/agent", { headers: next.headers })).status).toBe(401);
  });

  it("handles simultaneous edits, preserves custom answers and keeps daily reports private", async () => {
    const { owner, other, userId, grant } = await fixture();
    const { invoke } = await grant();
    const peer = await grant(all, other);
    const custom = [{ id: "a", title: "What changed?", answer: "The delay." }];
    const responses = { dayActivity: "Initial", tomorrowPlan: "First", additionalQuestions: custom, emotionalDrain: "Noise" };
    const key = { userId, date };
    const original = await owner.mutation(api.reports.submitDaily, { ...key, responses, expectedSubmittedAt: null });
    const revision = original.submittedAt;
    const update = { date, dayActivity: "Revised", tomorrowPlan: "Second" };
    expect(await invoke("save_daily_report", update)).toHaveProperty("error");
    const saved = await invoke("save_daily_report", { ...update, expectedSubmittedAt: revision });
    expect(saved.submittedAt).toBeGreaterThan(revision);
    expect((await invoke("save_daily_report", update)).unchanged).toBe(true);
    expect(await invoke("save_daily_report", { ...update, tomorrowPlan: "Third", expectedSubmittedAt: revision })).toHaveProperty("error");
    await expect(owner.mutation(api.reports.submitDaily, { ...key, responses, expectedSubmittedAt: revision })).rejects.toThrow("Report changed");
    const current = await owner.query(api.reports.getDailyReport, key);
    expect(current.responses).toMatchObject({ additionalQuestions: custom, tomorrowPlan: "Second", emotionalDrain: "Noise" });
    expect(await peer.invoke("get_daily_report", { date })).toBeNull();
    expect(await peer.invoke("list_daily_reports", range)).toEqual([]);
  });

  it("upserts tracker fields, preserves other values and separates learning notes from scores", async () => {
    const { grant, other, userId, owner } = await fixture();
    const { invoke } = await grant();
    const peer = await grant(all, other);
    expect((await invoke("get_progress")).composite).toBeNull();
    const trackerId = await owner.mutation(api.trackers.create, {
      userId, name: "Practice", cadence: "daily", color: "blue",
      fields: [
        { key: "minutes", type: "duration", label: "Minutes", target: 60, weight: 1, direction: "higher" },
        { key: "notes", type: "text", label: "Notes", weight: 0 },
      ],
    });
    const log = values => invoke("log_tracker", { date, trackerId, values });
    for (const values of [{}, { invalid: 5 }, { minutes: -1 }, { minutes: "45" }, { notes: true }])
      expect(await log(values)).toHaveProperty("error");
    expect((await log({ notes: "Review" })).score).toBeNull();
    expect((await invoke("get_progress")).composite).toBeNull();
    const series = () => owner.query(api.trackers.getSeries, { userId, days: 2 });
    expect((await series()).series.map(d => d.composite)).toEqual([null, null]);
    expect((await log({ minutes: 0 })).score).toBe(0);
    expect((await series()).series.map(d => d.composite)).toEqual([null, 0]);
    expect((await log({ minutes: 45 })).score).toBe(75);
    expect((await invoke("get_tracker_entries", { trackerId, ...range }))[0].values).toEqual({ minutes: 45, notes: "Review" });
    expect(await peer.invoke("log_tracker", { date, trackerId, values: { minutes: 50 } })).toHaveProperty("error");
    expect(await peer.invoke("get_tracker_entries", { trackerId, ...range })).toHaveProperty("error");
    const activity = { skill: "Systems", date, minutes: 10 };
    await invoke("log_study_session", activity);
    expect((await invoke("log_study_session", activity)).unchanged).toBe(true);
    expect((await invoke("get_study_log", range)).totalMinutes).toBe(10);
    expect((await peer.invoke("get_study_log", range)).sessions).toEqual([]);
    expect((await invoke("get_progress")).composite).toBe(75);
    expect((await owner.query(api.trackers.getOverview, { userId })).composite).toBe(75);
    await owner.mutation(api.users.updateTimezone, { userId, timezone: "Pacific/Auckland" });
    await owner.mutation(api.users.updateTimezone, { userId, timezone: "UTC", ifMissing: true });
    const tomorrow = "2026-07-13";
    await invoke("log_tracker", { trackerId, date: tomorrow, values: { minutes: 0 } });
    const progress = await invoke("get_progress");
    expect(progress.asOf).toBe(tomorrow);
    expect(progress.composite).toBe(38);
    expect(progress.trackers[0].streak).toBe(2);
    const web = await owner.query(api.trackers.getOverview, { userId });
    expect(web.asOf).toBe(tomorrow);
    expect(web.composite).toBe(progress.composite);
  });
});

describe("MCP protocol", () => {
  it("gives a connected assistant an approval step and separate instructions for each permitted activity", async () => {
    vi.useRealTimers();
    const invoke = vi.fn();
    const client = new Client({ name: "reports-prompts", version: "1" });
    const server = createReportsServer({ ...all, curriculum: "assess" }, invoke);
    const [local, remote] = InMemoryTransport.createLinkedPair();
    await server.connect(remote);
    await client.connect(local);
    try {
      const read = async name => (await client.getPrompt({ name })).messages[0].content.text;
      const checkIn = await read("daily_check_in");
      expect(checkIn).toContain("approval before using save_daily_report");
      expect(checkIn).toContain("expectedSubmittedAt");
      expect(checkIn).toContain("get_tracker_entries");
      expect(checkIn).toContain("get_study_log");
      expect(await read("progress_review")).toContain("missing entries separately from zero values");
      expect(await read("study_log_review")).toContain("cannot establish mastery");
      expect(await read("study_review")).toContain("approval before using record_assessment");
      expect(invoke).not.toHaveBeenCalled();
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("requires a bearer, checks the browser origin and never treats a cookie as an agent", async () => {
    const request = headers => new Request("https://www.reports.quest/mcp", { method: "POST", headers });
    const denied = await serveMcp(request({ Cookie: "session=abc" }));
    expect(denied.status).toBe(401);
    expect(denied.headers.get("WWW-Authenticate")).toMatch(/Bearer/);
    expect(denied.headers.get("Cache-Control")).toContain("no-store");
    expect((await serveMcp(request({ Origin: "https://example.org" }))).status).toBe(403);
    expect((await serveMcp(request({ Authorization: "Bearer rq_" + "a".repeat(43) }))).status).toBe(503);
  });

  it.each([["off", 0], ["read", 7], ["assess", 8], ["manage", 12]])(
    "discovers only permitted tools and prompts for curriculum scope %s", async (curriculum, count) => {
      vi.useRealTimers();
      const invoke = vi.fn(async () => ({ ok: true }));
      const client = new Client({ name: "reports-tests", version: "1" });
      const server = createReportsServer({ ...off, reports: "read", curriculum }, invoke);
      const [local, remote] = InMemoryTransport.createLinkedPair();
      await server.connect(remote);
      await client.connect(local);
      try {
        const { tools } = await client.listTools();
        const names = tools.map(t => t.name);
        expect(names).toHaveLength(count + 2);
        expect(names).toContain("get_daily_report");
        expect(names).not.toContain("save_daily_report");
        expect(names).not.toContain("review_evidence");
        expect(names.includes("record_assessment")).toBe(count >= 8);
        expect(names.includes("create_curriculum")).toBe(count === 12);
        const result = await client.callTool({ name: "get_daily_report", arguments: { date } });
        expect(JSON.parse(result.content[0].text)).toEqual({ ok: true });
        expect(invoke).toHaveBeenCalledWith("get_daily_report", { date }, false);
        const denied = await client.callTool({ name: "save_daily_report", arguments: {} });
        expect(denied.isError).toBe(true);
        expect(invoke).toHaveBeenCalledTimes(1);
        const { prompts } = await client.listPrompts();
        expect(prompts.some(p => p.name === "study_review")).toBe(curriculum !== "off");
        const daily = (await client.getPrompt({ name: "daily_check_in" })).messages[0].content.text;
        expect(daily).toContain("read-only for reports");
        expect(daily).not.toMatch(/save_daily_report|get_tracker_entries|get_study_log/);
        if (curriculum !== "off") {
          const review = (await client.getPrompt({ name: "study_review" })).messages[0].content.text;
          expect(review).toContain("get_curriculum");
          expect(review).toContain("wait for my answer");
          expect(review.includes("record_assessment")).toBe(count >= 8);
          expect(review.includes("read-only curriculum access")).toBe(count === 7);
        }
      } finally {
        await client.close();
        await server.close();
      }
    },
  );
});

describe("Linked account operations", () => {
  it("honors the rollout hold and stages links in batches without losing historical IDs", async () => {
    const store = convexTest(schema, modules);
    const register = accountFactory(store);
    const imported = { clerkId: "user_old", email: "existing@example.test" };
    const userId = await store.run(async ctx => {
      await ctx.db.insert("accountImport", imported);
      return ctx.db.insert("users", { ...imported, name: "Existing", createdAt: Date.now() });
    });
    const account = await register(imported.email, "Existing");
    const status = () => store.query(internal.users.migrationStatus, { cursor: null });
    expect(await status()).toMatchObject({ missing: 1, pending: 0, linked: 0 });
    vi.stubEnv("ACCOUNT_IMPORT_PENDING", "1");
    expect(await store.mutation(internal.users.stageLegacyAccounts, {})).toEqual({ processed: 1, staged: 1 });
    expect(await store.mutation(internal.users.stageLegacyAccounts, {})).toEqual({ processed: 0, staged: 0 });
    expect(await status()).toMatchObject({ missing: 0, pending: 1, linked: 0 });
    expect(await account.ensure()).toBeNull();
    vi.stubEnv("ACCOUNT_IMPORT_PENDING", "0");
    expect((await account.ensure())._id).toBe(userId);
    expect(await status()).toMatchObject({ missing: 0, pending: 0, linked: 1 });
  });

  it("drains a multi-batch export and can repeat it without duplicating reservations", async () => {
    const store = convexTest(schema, modules);
    const queue = () => store.run(async ctx => {
      for (let i = 0; i < 205; i++) {
        await ctx.db.insert("accountImport", { clerkId: "user_" + i, email: "learner" + i + "@example.test" });
      }
    });
    const stage = () => store.mutation(internal.users.stageLegacyAccounts, {});
    for (const pass of [1, 2]) {
      await queue();
      for (const processed of [100, 100, 5, 0]) {
        expect(await stage()).toEqual({ processed, staged: pass === 1 ? processed : 0 });
      }
      expect(await store.run(ctx => ctx.db.query("accountLinks").collect())).toHaveLength(205);
      expect(await store.run(ctx => ctx.db.query("accountImport").first())).toBeNull();
    }
  });

  it("retains a conflicting batch for reconciliation and rolls back its earlier reservations", async () => {
    const store = convexTest(schema, modules);
    const address = "shared@example.test";
    await store.run(async ctx => {
      await ctx.db.insert("accountImport", { clerkId: "user_A", email: address });
      await ctx.db.insert("accountImport", { clerkId: "user_B", email: address });
    });
    await expect(store.mutation(internal.users.stageLegacyAccounts, {})).rejects.toThrow("Conflicting");
    expect(await store.run(ctx => ctx.db.query("accountImport").collect())).toHaveLength(2);
    expect(await store.run(ctx => ctx.db.query("accountLinks").first())).toBeNull();
  });

  it("limits rituals, task data, integrations and job status to the current owner", async () => {
    const { store, owner, other, userId, peerId } = await fixture();
    const ritualId = await owner.mutation(api.rituals.add, { userId, title: "Review" });
    await owner.mutation(api.rituals.toggle, { userId, ritualId, date });
    await expect(other.mutation(api.rituals.toggle, { userId: peerId, ritualId, date })).rejects.toThrow();
    await expect(other.mutation(api.rituals.remove, { ritualId })).rejects.toThrow();
    await expect(other.query(api.rituals.list, { userId })).rejects.toThrow();
    expect((await owner.query(api.rituals.getLog, { userId, date })).completedIds).toEqual([ritualId]);
    const link = { userId, platform: "trello", from: "settings" };
    await expect(other.action(api.integrations.begin, link)).rejects.toThrow();
    await expect(other.mutation(api.integrations.removeIntegration, {userId,platform:"trello"})).rejects.toThrow();
    await expect(other.query(api.integrations.getUserIntegrations, { userId })).rejects.toThrow();
    await expect(store.query(api.externalTasks.getTasksByUser, { userId })).rejects.toThrow();
    await expect(other.mutation(api.externalTasks.syncTasks, { userId, tasks: [] })).rejects.toThrow();
    await expect(other.action(api.ai.analyzeGoalHealth, { userId, reportText: "Testing" })).rejects.toThrow("Unauthorized");
    await expect(other.action(api.trackerAI.coach, { userId, date })).rejects.toThrow("Unauthorized");
    const jobId = await owner.mutation(api.agentJobs.createJob, { userId, intent: "Review" });
    await expect(other.mutation(api.agentJobs.completeJob, { jobId, userId: peerId })).rejects.toThrow();
    await expect(other.query(api.agentJobs.getJob, { jobId })).rejects.toThrow();
    expect((await owner.query(api.agentJobs.getJob, { jobId })).status).toBe("queued");
  });

  it("accepts signed billing events for both historical references and current user IDs", async () => {
    const { store, owner, userId } = await fixture();
    const secret = randomBytes(24).toString("base64");
    vi.stubEnv("CREEM_WEBHOOK_SECRET", secret);
    const clerkId = "user_legacy";
    await store.run(ctx => ctx.db.patch("users", userId, { clerkId }));
    const plan = async () => (await owner.query(api.users.current, {})).plan;
    const send = async (eventType, metadata, valid = true) => {
      const body = JSON.stringify({ eventType, object: { metadata, id: "sub_1", customer: { id: "c_1" } } });
      const signature = createHmac("sha256", secret).update(body).digest("hex");
      const res = await store.fetch("/billing/creem", {
        method: "POST", headers: { "creem-signature": valid ? signature : "0".repeat(64) }, body,
      });
      return res.status;
    };
    expect(await send("subscription.active", { reportsUserId: userId }, false)).toBe(401);
    expect(await plan()).toBeUndefined();
    expect(await send("subscription.active", { clerkId })).toBe(200);
    expect(await plan()).toBe("pro");
    expect(await send("subscription.canceled")).toBe(200);
    expect(await plan()).toBe("free");
    expect(await send("checkout.completed", { reportsUserId: userId })).toBe(200);
    expect(await plan()).toBe("pro");
  });
});

describe("Provider connections", () => {
  it("binds a single pending attempt to its owner, toolkit and active provider account", async () => {
    const {owner, other, userId, peerId}=await fixture();
    const person=await owner.query(api.users.current,{});
    const ownerId=person.clerkId??person.authId;
    const platform="trello";
    const from="projects";
    const params={userId,platform,from};
    const connectionId="ca_123";
    let callback;
    let status="INITIATED";
    let actualOwner=ownerId;
    let toolkit=platform;
    let proxyCalls=0;
    let result={status:200,data:[{id:"abc",name:"Design",url:"https://trello.com/b/abc"}]};
    vi.stubEnv("SITE_URL","https://reports.example.test");
    vi.stubEnv("COMPOSIO_API_KEY","test-only");
    vi.stubGlobal("fetch",vi.fn(async(url,init)=>{
      const path=new URL(url).pathname;
      const data=init.body?JSON.parse(init.body):null;
      if(path.endsWith("/session")){
        expect(data).toEqual({user_id:ownerId,toolkits:{enable:[platform]}});
        return Response.json({session_id:"ss_one"});
      }
      if(path.endsWith("/ss_one/link")){
        callback=new URL(data.callback_url);
        expect(callback.origin).toBe("https://reports.example.test");
        expect(data.toolkit).toBe(platform);
        return Response.json({connected_account_id:connectionId,redirect_url:"https://connect.composio.dev/link/attempt"});
      }
      if(path.endsWith("/connected_accounts/"+connectionId)){
        return Response.json({user_id:actualOwner,toolkit:{slug:toolkit},status,id:connectionId});
      }
      if(path.endsWith("/tools/execute/proxy")){
        proxyCalls++;
        expect(data).toMatchObject({user_id:ownerId,connected_account_id:connectionId,method:"GET",endpoint:"https://api.trello.com/1/members/me/boards"});
        return Response.json(result);
      }
      throw Error("Unexpected provider request");
    }));
    const begin=()=>owner.action(api.integrations.begin,params);
    const list=()=>owner.query(api.integrations.getUserIntegrations,{userId});
    const projects=()=>owner.action(api.integrations.projects,{userId,platform});
    expect(await begin()).toEqual({redirectUrl:"https://connect.composio.dev/link/attempt"});
    const attempt={userId,platform,connectionId,nonce:callback.searchParams.get("attempt")};
    const finish=(changes={})=>owner.action(api.integrations.complete,{...attempt,...changes});
    expect(await list()).toEqual([]);
    await expect(finish({nonce:"other"})).rejects.toThrow();
    await expect(finish({connectionId:"ca_other"})).rejects.toThrow();
    await expect(other.action(api.integrations.complete,{...attempt,userId:peerId})).rejects.toThrow();
    await expect(finish()).rejects.toThrow();
    status="ACTIVE";
    actualOwner="another-owner";
    await expect(finish()).rejects.toThrow();
    actualOwner=ownerId;
    toolkit="gmail";
    await expect(finish()).rejects.toThrow();
    expect(await list()).toEqual([]);
    toolkit=platform;
    expect(await finish()).toBe(from);
    await expect(finish()).rejects.toThrow();
    expect(await list()).toEqual([{platform,connected:true,connectedAt:expect.any(Number)}]);
    expect(await projects()).toEqual({status:"ok",created:1,updated:0});
    const imported=()=>owner.query(api.projects.list,{userId});
    const [item]=await imported();
    expect(item).toMatchObject({title:"Design",externalId:"trello:abc"});
    await owner.mutation(api.projects.update,{projectId:item._id,description:"My priorities",progress:73,status:"blocked",dueDate:"2027-04-01"});
    result={status:200,data:[{id:"abc",name:"Systems",desc:"New description",url:"https://example.test/"}]};
    expect(await projects()).toEqual({status:"ok",created:0,updated:1});
    expect(await imported()).toMatchObject([{title:"Systems",description:"My priorities",progress:73,status:"blocked",dueDate:"2027-04-01"}]);
    expect((await imported())[0].externalUrl).toBeUndefined();
    result={status:200,data:[]};
    expect(await projects()).toEqual({status:"ok",created:0,updated:0});
    result={status:500};
    expect(await projects()).toEqual({status:"unavailable"});
    status="REVOKED";
    expect(await projects()).toEqual({status:"disconnected"});
    expect(proxyCalls).toBe(4);
    await begin();
    status="ACTIVE";
    vi.advanceTimersByTime(16*60*1000);
    await expect(finish({nonce:callback.searchParams.get("attempt")})).rejects.toThrow();
    expect(await list()).toHaveLength(1);
    await owner.mutation(api.integrations.removeIntegration,{userId,platform});
    expect(await list()).toEqual([]);
  });
});

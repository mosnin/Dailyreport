import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes, createHash } from "node:crypto";
import { initialize, verifyOriginal } from "../../scripts/private/bootstrap";
import { inspectAccounts } from "../../lib/private/identity";
import { save, required, Conflict } from "../../lib/private/storage";
import {
  activityHistory,
  searchHistory,
  agentRequest,
  connection,
  lookup,
  queries,
  write,
} from "../../lib/private/operations";
import { query } from "../../lib/private/records";

const fixture = {
  tables: {
    users: [
      {
        _id: "originalA",
        _creationTime: 1234,
        name: "Test A",
        email: "a@example.test",
        clerkId: "user_TestA",
        createdAt: 12,
        onboardingComplete: true,
      },
    ],
    dailyReports: [
      {
        _id: "existing",
        _creationTime: 1245,
        date: "2025-01-02",
        submittedAt: 9876,
        userId: "originalA",
        responses: { dayActivity: "Kept" },
      },
    ],
  },
  provider: [
    {
      id: "user_TestA",
      primary_email_address_id: "mail",
      email_addresses: [
        {
          id: "mail",
          email_address: "a@example.test",
          verification: { status: "verified" },
        },
      ],
    },
  ],
};
let dir: string, primary: string, secondary: string;
const call = (userId: string, date = "2025-01-02") => ({
  name: "reports:getDailyReport",
  args: { userId, date },
});
before(async () => {
  assert(!process.env.VERCEL);
  delete process.env.OPENAI_API_KEY;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  dir = await mkdtemp(join(tmpdir(), "reports-test-"));
  Object.assign(process.env, {
    SITE_URL: "http://localhost:3024",
    REPORTS_LOCAL_DATA: dir,
    REPORTS_STORE_SECRET: randomBytes(32).toString("hex"),
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  });
  const mismatch = structuredClone(fixture);
  mismatch.provider[0].email_addresses[0].verification.status = "pending";
  await assert.rejects(initialize(mismatch));
  await initialize(fixture);
  primary = (await inspectAccounts((await required("identity")).bytes))[0].id;
  secondary = randomBytes(16).toString("hex");
  await lookup({
    id: secondary,
    email: "b@example.test",
    name: "Test B",
    emailVerified: true,
  });
});
after(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
});

test("matches the verified inventory and preserves the source and stable IDs", async () => {
  const result = await verifyOriginal(fixture);
  assert.deepEqual([result.accounts, result.rows], [1, 2]);
  assert.deepEqual(
    await queries(primary, [call("originalA")]),
    fixture.tables.dailyReports,
  );
  const profile = await query((r) => r.profile(primary));
  assert.equal(profile?.clerkId, "user_TestA");
  assert.equal(profile?._id, "originalA");
});
test("searches imported reports without exposing a direct endpoint or writing data", async () => {
  const before = await required("updates");
  const through = "2026-01-01";
  const hits = await searchHistory(primary, "originalA", through, "kept");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].href, "/reports/daily?date=2025-01-02");
  await assert.rejects(searchHistory(secondary, "originalA", through, "kept"));
  await assert.rejects(queries(primary, [
    {name: "reports:findEntries", args: {userId:"originalA", text:"kept", through, first:true}},
  ]));
  assert.deepEqual((await required("updates")).bytes, before.bytes);
});
test("progress includes an imported reflection without exposing another account or its text", async () => {
  const through = "2026-02-01";
  const before = await required("updates");
  assert.deepEqual(await activityHistory(primary, "originalA", through), [
    { date: "2025-01-02", report: true, trackers: 0, minutes: 0, practice: false },
  ]);
  await assert.rejects(activityHistory(secondary, "originalA", through));
  await assert.rejects(queries(primary, [
    {name: "analytics:activity", args: {userId: "originalA", through}},
  ]));
  assert.deepEqual((await required("updates")).bytes, before.bytes);
});
test("enforces owner bindings, grant boundaries and public function selection", async () => {
  await assert.rejects(queries(secondary, [call("originalA")]));
  await assert.rejects(
    queries(primary, [
      { name: "users:migrationStatus", args: { cursor: null } },
    ]),
  );
  await assert.rejects(
    write(
      primary,
      { name: "agentKeys:revoke", args: { id: "missing" } },
      "mutation",
    ),
  );
  await assert.rejects(
    lookup({
      id: "different",
      email: "a@example.test",
      name: "A",
      emailVerified: true,
    }),
  );
});
test("only one of two edits against a single revision can commit", async () => {
  const attempt = (value: string) =>
    write(
      primary,
      {
        name: "reports:submitDaily",
        args: {
          date: "2025-01-02",
          userId: "originalA",
          responses: { dayActivity: value },
          expectedSubmittedAt: 9876,
        },
      },
      "mutation",
    );
  const settled = await Promise.allSettled([
    attempt("First"),
    attempt("Second"),
  ]);
  assert.equal(
    settled.filter((r) => r.status === "fulfilled").length,
    1,
    JSON.stringify(settled),
  );
  const [row] = (await queries(primary, [
    call("originalA"),
  ])) as typeof fixture.tables.dailyReports;
  assert.equal(row._id, "existing");
  assert(row.submittedAt > 9876);
  assert.equal(row.responses.dayActivity, "First");
  const snapshot = await required("updates");
  await save("updates", snapshot.bytes, snapshot.etag);
  await assert.rejects(
    save("updates", snapshot.bytes, snapshot.etag),
    Conflict,
  );
  await assert.rejects(save("original", snapshot.bytes, snapshot.etag));
});
test("MCP and the journal read one version and revocation takes effect immediately", async () => {
  const token = "rq_" + randomBytes(32).toString("base64url");
  const digest = createHash("sha256").update(token).digest("hex");
  const id = await connection(primary, "issue", {
    digest,
    label: "Test reader",
    access: {
      reports: "read",
      trackers: "off",
      study: "off",
      curriculum: "off",
    },
  });
  const resp = await agentRequest(token, {
    name: "get_daily_report",
    args: { date: "2025-01-02" },
  });
  assert.equal(resp.status, 200);
  assert.equal((await resp.json()).responses.dayActivity, "First");
  assert.equal(
    (
      await agentRequest(token, {
        name: "save_daily_report",
        args: { date: "2025-01-03", dayActivity: "test", tomorrowPlan: "next" },
      })
    ).status,
    403,
  );
  await connection(primary, "revoke", { id });
  assert.equal((await agentRequest(token)).status, 401);
});

test("only the owner can retrieve report context and update a weekly revision", async () => {
  const context = {name:"reports:reviewContext",args:{userId:"originalA",start:"2024-12-30",weekly:true}};
  const result = await queries(primary,[context]) as { daily: {date:string}[] }[];
  assert(result[0].daily.some(d=>d.date==="2025-01-02"));
  await assert.rejects(queries(secondary,[context]));
  const args = {userId:"originalA",weekStartDate:context.args.start,expectedSubmittedAt:null,
    responses:{weekActivity:"Interval",nextWeekPlan:"Compare approaches."}};
  const action = {name:"reports:submitWeekly",args};
  await assert.rejects(write(secondary,action,"mutation"));
  const version = await write(primary,action,"mutation") as {submittedAt:number};
  assert(version.submittedAt>0);
  await assert.rejects(write(primary,action,"mutation"));
  const [next] = await queries(primary,[{...context,args:{...context.args,start:"2025-01-06"}}]) as { plan:string }[];
  assert.equal(next.plan,args.responses.nextWeekPlan);
});

test("a remote check-in can resolve an edit without overwriting the rest of the day", async () => {
  const args = {userId:"originalA",date:"2025-01-02"};
  const call = (fields:Record<string,unknown>)=>({name:"finances:upsert",args:{...args,...fields}});
  await write(primary,call({income:180,notes:"review",expected:{}}),"mutation");
  await write(primary,call({spending:0,expected:{}}),"mutation");
  await assert.rejects(write(primary,call({spending:10,expected:{}}),"mutation"));
  await write(primary,call({clear:["notes"],expected:{notes:"review"}}),"mutation");
  const query={name:"finances:getForDate",args};
  const [after]=await queries(primary,[query]) as {income:number;spending:number;notes?:string}[];
  assert.equal(after.income,180);
  assert.equal(after.spending,0);
  assert(!("notes" in after));
  await assert.rejects(queries(secondary,[query]));
});

test("links an owned practice item, study note and project without exposing them to another account", async () => {
  const userId="originalA", day="2025-01-06";
  const linkedGoalId=await write(primary,{name:"goals:add",args:{userId,category:"weekly",periodKey:day,title:"Explain feedback"}},"mutation");
  const linkedGrowthId=await write(primary,{name:"growth:add",args:{userId,type:"skill",title:"Block diagrams",linkedGoalId}},"mutation");
  const projectId=await write(primary,{name:"projects:create",args:{userId,title:"Lab",linkedGoalId}},"mutation");
  await write(primary,{name:"education:log",args:{userId,date:day,skill:"Block diagrams",minutes:25,linkedGoalId,linkedGrowthId}},"mutation");
  const refs=[
    {name:"goals:forLinks",args:{userId,day}},
    {name:"growth:list",args:{userId}},
    {name:"projects:get",args:{projectId}},
  ];
  const [goals,skills,detail]=await queries(primary,refs) as [
    {_id:string;current:boolean}[],{practice:{minutes:number}}[],{project:{linkedGoalId:string}}
  ];
  assert(goals.some(g=>g._id===linkedGoalId&&g.current));
  assert.equal(skills[0].practice.minutes,25);
  assert.equal(detail.project.linkedGoalId,linkedGoalId);
  await assert.rejects(queries(secondary,refs.slice(0,1)));
  await assert.rejects(queries(secondary,refs.slice(2,3)));
});

test("keeps private practice snapshots, history markers and writing preferences under one account", async () => {
  const userId = "originalA", date = "2025-01-08", title = "Play a recital";
  const dreamId = await write(primary, {name:"dreams:add", args:{userId, title, category:"other"}}, "mutation");
  const practice = {name:"visualizations:rehearse", args:{userId, date, dreamId, expectedTitle:title}};
  await assert.rejects(write(secondary,practice,"mutation"));
  await write(primary,practice,"mutation");
  await write(primary,practice,"mutation");
  await write(primary,{name:"users:updateStyles",args:{userId,visualizationStyle:"narrative"}},"mutation");
  await write(primary,{name:"dreams:updateTitle",args:{dreamId,title:"Second recital",expectedTitle:title}},"mutation");
  const refs = [
    {name:"visualizations:getForDate",args:{userId,date}},
    {name:"rituals:getCalendarData",args:{userId,year:2025,month:0}},
    {name:"aiInternal:inspirationContext",args:{userId,today:date}},
    {name:"users:current",args:{}},
  ];
  const [scene,calendar,reading,settings]=await queries(primary,refs) as [
    {rehearsals:unknown[]},Record<string,{practice?:boolean}>,{dates:string[]},{visualizationStyle:string}
  ];
  assert.deepEqual(scene.rehearsals,[{dreamId,title}]);
  assert(calendar[date].practice);
  assert.deepEqual(reading.dates,[]);
  assert.equal(settings.visualizationStyle,"narrative");
  await assert.rejects(queries(secondary,[refs[2]]));
});

// Exercise real Convex functions with the in-memory Convex runtime. No production
// account, mail service, scheduled AI call or remote database is used.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { convexTest } from "convex-test";
import { accountFactory } from "./identity";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";
import { changeAnswer, changedAnswers, reconcile } from "../lib/checkIn";
const modules = import.meta.glob("../convex/**/*.*s");
const fixture = async () => {
  const store = convexTest(schema, modules);
  const register = accountFactory(store);
  const { owner, claims } = await register("learner@example.test", "Learner");
  const { owner: other } = await register("peer@example.test", "Peer");
  const userId = (await owner.mutation(api.users.ensure, {}))._id;
  const peerId = (await other.mutation(api.users.ensure, {}))._id;
  return { store, owner, other, userId, peerId, claims };
};
const date = "2026-09-15";
const entry = {
  dayActivity: "Designed a new controller.",
  tomorrowPlan: "Compare delay models.",
  additionalQuestions: [{ id: "prompt-1", title: "Counterexample?", answer: "A dead zone." }],
  peopleMetToday: [],
  dailyGoals: [],
  problemsToSolve: [],
  problemsSolvedToday: [],
  emotionalDrain: "",
  didAffirmations: false,
};
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(date + "T12:00:00Z"));
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});
describe("Daily Report transactions", () => {
  it("creates a day, opens it in another session, edits it and retains custom responses and adjacent days", async () => {
    const { store, owner, userId, claims } = await fixture();
    const query = { userId, date };
    expect(await owner.query(api.reports.getDailyReport, query)).toBeNull();
    const id = await owner.mutation(api.reports.submitDaily, { ...query, responses: entry });
    const anotherSession = store.withIdentity(claims);
    const first = await anotherSession.query(api.reports.getDailyReport, query);
    expect(first.responses).toEqual(entry);
    await anotherSession.mutation(api.reports.submitDaily, {
      userId,
      date: "2026-09-14",
      responses: { ...entry, dayActivity: "Previous day" },
    });
    const result = await owner.mutation(api.reports.submitDaily, {
      ...query,
      responses: { ...first.responses, tomorrowPlan: "Revise assumptions." },
    });
    expect(result).toEqual(id);
    const reopened = await anotherSession.query(api.reports.getDailyReport, query);
    expect(reopened.responses.tomorrowPlan).toBe("Revise assumptions.");
    expect(reopened.responses.additionalQuestions).toEqual(entry.additionalQuestions);
    const yesterday = await owner.query(api.reports.getDailyReport, { userId, date: "2026-09-14" });
    expect(yesterday.responses.dayActivity).toBe("Previous day");
    expect(await store.run((ctx) => ctx.db.query("dailyReports").collect())).toHaveLength(2);
    const month = await owner.query(api.reports.getCalendarData, { userId, year: 2026, month: 8 });
    expect(month.daily[date]).toBe(true);
    expect(month.daily["2026-09-14"]).toBe(true);
  });
  it("preserves account boundaries for journal entries, writing, and calendar summaries", async () => {
    const { owner, other, userId, peerId, store } = await fixture();
    await owner.mutation(api.reports.submitDaily, { userId, date, responses: entry });
    expect(await other.query(api.reports.getDailyReport, { userId, date })).toBeNull();
    expect(await other.query(api.reports.getDailyReport, { userId: peerId, date })).toBeNull();
    expect(await store.query(api.reports.getDailyReport, { userId, date })).toBeNull();
    expect((await other.query(api.reports.getCalendarData, { userId, year: 2026, month: 8 })).daily).toEqual(
      {},
    );
    await expect(other.mutation(api.reports.submitDaily, { userId, date, responses: {} })).rejects.toThrow(
      "Unauthorized",
    );
    expect((await owner.query(api.reports.getDailyReport, { userId, date })).responses).toEqual(entry);
  });
  it("updates a weekly report in place and keeps daily replies unchanged", async () => {
    const { owner, userId } = await fixture();
    const week = { userId, weekStartDate: "2026-09-14" };
    const first = await owner.mutation(api.reports.submitWeekly, { ...week, responses: { notes: "One" } });
    const next = await owner.mutation(api.reports.submitWeekly, { ...week, responses: { notes: "Two" } });
    expect(next).toBe(first);
    expect((await owner.query(api.reports.getWeeklyReport, week)).responses.notes).toBe("Two");
    expect(await owner.query(api.reports.getDailyReport, { userId, date })).toBeNull();
  });
  it("keeps archived tracker history and requires a current version before permanent removal", async () => {
    const { owner, userId, other } = await fixture();
    const field = { key: "minutes", label: "Minutes", type: "duration", target: 30, weight: 1, direction:"higher" };
    const trackerId = await owner.mutation(api.trackers.create, {
      userId, name:"Reading", cadence:"daily", color:"sky", fields:[field],
    });
    const get = () => owner.query(api.trackers.get, { trackerId });
    const original = await get();
    const args = { trackerId, expectedUpdatedAt: original.updatedAt };
    const entry = { userId, trackerId, date, values:{ minutes:15 } };
    await owner.mutation(api.trackers.logEntry,entry);
    await expect(owner.mutation(api.trackers.remove,args)).rejects.toThrow(/Archive/);
    await expect(other.mutation(api.trackers.update,{...args,archived:true})).rejects.toThrow();
    await expect(owner.mutation(api.trackers.update,{...args,fields:[{...field,type:"number"}]})).rejects.toThrow(/types/);
    await owner.mutation(api.trackers.update,{...args, archived:true});
    const archived = await get();
    expect(archived.archived).toBe(true);
    expect(await owner.query(api.trackers.list,{userId})).toEqual([]);
    expect(await owner.query(api.trackers.getTodayChecklist,{userId,date})).toEqual([]);
    await expect(owner.mutation(api.trackers.logEntry,entry)).rejects.toThrow();
    await expect(owner.mutation(api.trackers.update,{...args,name:"Old edit"})).rejects.toThrow(/changed/);
    await expect(owner.mutation(api.trackers.remove,args)).rejects.toThrow(/changed/);
    await owner.mutation(api.trackers.update,{trackerId,expectedUpdatedAt:archived.updatedAt,archived:false});
    expect((await owner.query(api.trackers.list,{userId}))[0]._id).toBe(trackerId);
    expect((await owner.query(api.trackers.getEntry,{trackerId,date})).score).toBe(50);
  });

  it("merges separate check-in answers but never overwrites a conflicting edit without review", async () => {
    const { owner, userId } = await fixture();
    const create = { userId, name:"Reading", color:"sky", cadence:"weekly", fields:[
      { key:"minutes", label:"Minutes", type:"duration", target:30, weight:1, direction:"higher" },
      { key:"notes", label:"Notes", type:"text", weight:0 },
    ] };
    await expect(owner.mutation(api.trackers.create,{...create, fields:[]})).rejects.toThrow(/at least one/);
    const trackerId = await owner.mutation(api.trackers.create, create);
    const latest = async () => (await owner.query(api.trackers.getDueToday, {userId,date}))[0];
    const input = { userId, trackerId, date, period:true, merge:true };
    const save = ({ base, edits }) => owner.mutation(api.trackers.logEntry, {...input, values:edits, expected:base});
    const empty = await latest();
    const note = changeAnswer(undefined, empty, "notes", "Practice");
    const minutes = changeAnswer(undefined, empty, "minutes", 0);
    expect(minutes.base).toEqual({ date, trackerUpdatedAt:empty.trackerUpdatedAt, values:{ minutes:null } });
    await save(note);
    await save(minutes);
    const first = await latest();
    expect(first.values).toEqual({ minutes:0, notes:"Practice" });
    const local = changeAnswer(changeAnswer(undefined,first,"minutes",60),first,"notes","Updated");
    const other = changeAnswer(undefined,first,"minutes",20);
    await save(other);
    await save(other); // a retry with the same value is safe
    await expect(save(local)).rejects.toThrow(/changed/);
    const changed = await latest();
    expect(changed.values).toEqual({minutes:20, notes:"Practice"});
    expect(changedAnswers(local.base, changed, local.edits)).toEqual(["minutes"]);
    await save(reconcile(local,changed,false));
    const reviewed = await latest();
    expect(reviewed.values).toEqual({minutes:20, notes:"Updated"});
    await save(reconcile(local,reviewed,true));
    expect((await latest()).values).toEqual({minutes:60, notes:"Updated"});
    await expect(save({...local,base:{...local.base,date:"2026-09-14"}})).rejects.toThrow(/changed/);
  });

  it("pages through older archived answers including written notes and never crosses accounts", async () => {
    const { owner, other, userId } = await fixture();
    const trackerId = await owner.mutation(api.trackers.create,{
      userId, name:"Questions", cadence:"daily", color:"sky",
      fields:[{key:"why",label:"Why?",type:"text",weight:0}],
    });
    for(let i=1;i<=14;i++) await owner.mutation(api.trackers.logEntry,{
      userId, trackerId,date:"2024-09-"+String(i).padStart(2,"0"),values:{why:"Entry "+i}
    });
    const tracker=await owner.query(api.trackers.get,{trackerId});
    await owner.mutation(api.trackers.update,{trackerId,archived:true,expectedUpdatedAt:tracker.updatedAt});
    const read=through=>owner.query(api.trackers.history,{trackerId,through});
    await expect(other.query(api.trackers.history,{trackerId,through:date})).rejects.toThrow();
    const recent=await read(date);
    expect(recent.rows).toHaveLength(12);
    expect(recent.rows[0]).toMatchObject({values:{why:"Entry 14"},scored:false});
    const older=await read(recent.next);
    expect(older.rows.map(row=>row.values.why)).toEqual(["Entry 2","Entry 1"]);
    expect(older.next).toBeNull();
    expect(await read("2024-08-31")).toEqual({rows:[],next:null});
  });

  it("logs a tracker, changes the score and reopens the same entry", async () => {
    const { owner, userId, other } = await fixture();
    const trackerId = await owner.mutation(api.trackers.create, {
      userId,
      name: "Deep work",
      color: "blue",
      cadence: "daily",
      fields: [{ key: "hours", label: "Hours", type: "number", target: 4, weight: 1, direction: "higher" }],
    });
    const data = { userId, trackerId, date };
    const first = await owner.mutation(api.trackers.logEntry, { ...data, values: { hours: 3 } });
    expect((await owner.query(api.trackers.getEntry, { date, trackerId })).score).toBe(75);
    expect(await owner.mutation(api.trackers.logEntry, { ...data, values: { hours: 4 } })).toBe(first);
    expect((await owner.query(api.trackers.getEntry, { date, trackerId })).score).toBe(100);
    expect(await other.query(api.trackers.getEntry, { date, trackerId })).toBeNull();
    expect(
      (await owner.query(api.trackers.getTodayChecklist, { date, userId })).some(
        (t) => t._id === trackerId && t.done,
      ),
    ).toBe(true);
  });
});

describe("Better Auth profile migration", () => {
  it("pre-provisions verified users transactionally, retaining historical keys and requiring a new login", async () => {
    const store = convexTest(schema, modules);
    accountFactory(store);
    const original = { clerkId: "user_789", email: "return@example.test", name: "Long time user",
      plan: "pro", timezone: "Europe/Paris", bio: "Notes", createdAt: Date.now() - 100000 };
    const userId = await store.run(ctx => ctx.db.insert("users", original));
    const reportId = await store.run(ctx => ctx.db.insert("dailyReports", { userId, date, responses: entry, submittedAt: Date.now() }));
    const accounts = [{ email: original.email, clerkId: original.clerkId },
      { email: "studyonly@example.test", clerkId: "user_222" }];
    await store.mutation(internal.users.stageLegacyAccounts, { accounts });
    const provision = () => store.mutation(internal.users.provisionLegacyAccounts);
    await expect(provision()).rejects.toThrow("hold");
    vi.stubEnv("ACCOUNT_IMPORT_PENDING", "1");
    try {
      expect(await provision()).toEqual({ provisioned: 2 });
      expect(await provision()).toEqual({ provisioned: 0 });
      expect(await store.mutation(internal.users.stageLegacyAccounts, { accounts })).toEqual({ staged: 0 });
      expect(await store.query(internal.users.migrationStatus, { cursor: null }))
        .toEqual({ linked: 2, missing: 0, pending: 0, cursor: null });
      const saved = await store.run(ctx => ctx.db.get("users", userId));
      expect(saved).toMatchObject({ ...original, _id: userId, authId: expect.any(String) });
      expect(await store.query(api.users.current)).toBeNull();
      expect(await store.withIdentity({ subject: original.clerkId }).query(api.users.current)).toBeNull();
      const newLogin = store.withIdentity({ subject: saved.authId });
      expect(await newLogin.query(api.reports.getDailyReport, { userId, date })).toMatchObject({ _id: reportId, responses: entry });
    } finally { vi.unstubAllEnvs(); }
  });
  it("fails the entire provisioning batch if there is an existing identity or changed email", async () => {
    const store = convexTest(schema, modules);
    const register = accountFactory(store);
    const accounts = ["a", "b"].map(id => ({ email: id + "@example.test", clerkId: "user_" + id }));
    await store.mutation(internal.users.stageLegacyAccounts, { accounts });
    await register(accounts[1].email, "Someone", false);
    vi.stubEnv("ACCOUNT_IMPORT_PENDING", "1");
    try {
      await expect(store.mutation(internal.users.provisionLegacyAccounts)).rejects.toThrow("Reconcile");
      expect(await store.run(ctx => ctx.db.query("users").collect())).toHaveLength(0);
      expect(await store.run(ctx => ctx.db.query("accountLinks").collect())).toHaveLength(2);
    } finally { vi.unstubAllEnvs(); }
  });
  it("preserves existing records and the learning subject only after a verified, unambiguous link", async () => {
    const store = convexTest(schema, modules);
    const register = accountFactory(store);
    const account = { clerkId: "user_123", email: "existing@example.test" };
    const userId = await store.run(ctx => ctx.db.insert("users", {
      ...account, name: "Existing", plan: "pro", createdAt: Date.now(),
    }));
    await store.run(ctx => ctx.db.insert("dailyReports", { userId, date, responses: entry, submittedAt: Date.now() }));
    const user = await register(account.email, "Returning");
    expect(await user.ensure()).toBeNull();
    expect(await user.owner.query(api.reports.getDailyReport, { userId, date })).toBeNull();
    const stage = (...accounts) => store.mutation(internal.users.stageLegacyAccounts, { accounts });
    expect(await stage(account)).toEqual({ staged: 1 });
    expect(await stage(account)).toEqual({ staged: 0 });
    await expect(stage({ ...account, clerkId: "user_other" })).rejects.toThrow("Conflicting");
    await expect(stage({ ...account, email: "other@example.test" })).rejects.toThrow("Conflicting");
    const linked = await user.ensure();
    expect(linked).toMatchObject({ ...account, _id: userId, name: "Existing", plan: "pro", authId: user.claims.subject });
    expect(await user.ensure()).toEqual(linked);
    expect(await stage(account)).toEqual({ staged: 0 });
    expect((await user.owner.query(api.reports.getDailyReport, { userId, date })).responses).toEqual(entry);
    expect(await store.withIdentity({ subject: account.clerkId }).query(api.users.current, {})).toBeNull();
  });
  it("requires a verified account, even when a legacy subject is reserved", async () => {
    const store = convexTest(schema, modules);
    const register = accountFactory(store);
    const email = "learning@example.test";
    await store.mutation(internal.users.stageLegacyAccounts, { accounts: [{ email, clerkId: "user_456" }] });
    const user = await register(email, "Existing", false);
    await expect(user.ensure()).rejects.toThrow("Verified email required");
    await expect(store.mutation(api.users.ensure, {})).rejects.toThrow();
    expect(await store.run(ctx => ctx.db.query("users").first())).toBeNull();
  });
  it("keeps the original learning subject for users without a journal", async () => {
    const store = convexTest(schema, modules);
    const register = accountFactory(store);
    const email = "learning@example.test";
    await store.mutation(internal.users.stageLegacyAccounts, { accounts: [{ email, clerkId: "user_456" }] });
    const user = await register(email, "Existing");
    expect(await user.ensure()).toMatchObject({ email, clerkId: "user_456", authId: user.claims.subject });
  });
});

describe("Applied IQ study notes", () => {
  it("counts each submitted study draft once after a lost reply, including simultaneous retries", async () => {
    const { owner, userId, other, peerId } = await fixture();
    const session = {userId, date, minutes: 13, skill: "Sociology", whatLearned: "Cohorts",
      topicId: "population", saveId:"study-2026-session-1"};
    const save = (args) => owner.mutation(api.education.log, args);
    const ids = await Promise.all([save(session),save(session)]);
    expect(ids[0]).toBe(ids[1]);
    expect(await save({...session, skill:" Sociology "})).toBe(ids[0]);
    await expect(save({...session,minutes:14})).rejects.toThrow(/already/);
    await expect(save({...session,topicId:"different"})).rejects.toThrow(/already/);
    await expect(save({...session,saveId:""})).rejects.toThrow();
    await expect(other.mutation(api.education.log, session)).rejects.toThrow();
    expect(await other.mutation(api.education.log, {...session,userId:peerId})).not.toBe(ids[0]);
    expect(await owner.query(api.education.getForDate,{userId,date})).toHaveLength(1);
    expect(await save({...session, saveId:"study-2026-session-2"})).not.toBe(ids[0]);
    expect(await owner.query(api.education.getForDate,{userId,date})).toHaveLength(2);
  });

  it("keeps topic notes inside their owner's log and requires a current revision to edit", async () => {
    const { owner, userId, other, peerId } = await fixture();
    const topicId = "retrieval";
    const reading = { userId, date, topicId, skill: "Retrieval", whatLearned: "Testing effect", minutes: 12 };
    const id = await owner.mutation(api.education.log, reading);
    const query = { userId, topicId };
    const { items: [note] } = await owner.query(api.education.notesForTopic, query);
    expect(note._id).toBe(id);
    const revision = { id, expected: note.createdAt, minutes: 14, whatLearned: "Free recall", notes: "Experiment 2" };
    await expect(other.query(api.education.notesForTopic, query)).rejects.toThrow();
    await expect(other.mutation(api.education.reviseNote, revision)).rejects.toThrow();
    expect(await other.query(api.education.notesForTopic, { userId: peerId, topicId })).toEqual({ items: [], more: false });
    await owner.mutation(api.education.reviseNote, revision);
    await expect(owner.mutation(api.education.reviseNote, revision)).rejects.toThrow(/changed/);
    const [saved] = await owner.query(api.education.getForDate, { userId, date });
    expect(saved).toMatchObject({ topicId, whatLearned: "Free recall", notes: "Experiment 2", minutes: 14 });
    expect(saved.mastery).toBeUndefined();
    const shelf = await owner.query(api.education.notebook, { userId });
    expect(shelf.items).toMatchObject([{id, topicId, snippet:"Free recall", minutes:14}]);
    expect(shelf.topics).toMatchObject([{topicId, count:1, latest:saved.editedAt}]);
    await expect(other.query(api.education.notebook, { userId })).rejects.toThrow();
    expect(await other.query(api.education.notebook, {userId:peerId})).toEqual({items:[],topics:[]});
    await expect(owner.mutation(api.education.log, { ...reading, minutes: 0 })).rejects.toThrow();
    await expect(owner.mutation(api.education.log, { ...reading, whatLearned: "  " })).rejects.toThrow();
  });

  it("paginates a busy topic without skipping older entries or duplicating the boundary", async () => {
    const { owner, userId } = await fixture();
    const query = { userId, topicId: "probability" };
    const ids = [];
    for (let i = 0; i < 22; i++) {
      vi.advanceTimersByTime(1000);
      ids.unshift(await owner.mutation(api.education.log, {
        ...query, date, skill: "Probability", minutes: 5, whatLearned: "Trial " + i,
      }));
    }
    const a = await owner.query(api.education.notesForTopic, query);
    const b = await owner.query(api.education.notesForTopic, { ...query, before: a.items.at(-1)._creationTime });
    expect(a.more).toBe(true);
    expect(b.more).toBe(false);
    expect(a.items.concat(b.items).map(t => t._id)).toEqual(ids);
    await owner.mutation(api.education.log, {userId, date, skill:"Other", minutes:5});
    const shelf = await owner.query(api.education.notebook, { userId });
    expect(shelf.items.map(note => note.id)).toEqual(ids.slice(0,3));
    expect(shelf.topics).toMatchObject([{topicId:"probability",count:22}]);
  });
});

describe("Progress across Reports and Applied IQ", () => {
  it("projects only the signed-in owner's activity, including sparse older dates", async () => {
    const {readHistory, shiftDay} = await import("../lib/progress");
    const {owner, other, store, userId, peerId} = await fixture();
    const dates = [-600, -91, -90, 0, 1].map(n => shiftDay(date, n));
    for (const day of dates) await owner.mutation(api.reports.submitDaily, { userId, date:day, responses:entry });
    await other.mutation(api.reports.submitDaily, { userId:peerId, date:"2026-09-14", responses:entry });
    await store.run(async ctx => {
      await ctx.db.insert("dailyReports", {userId, date:"2026-09-13", responses:{problemsToSolve:["private"]}, submittedAt:Date.now()});
      await ctx.db.insert("ritualLogs", {userId, date, completedIds:["private ritual"]});
      for (const minutes of [30,12]) await ctx.db.insert("educationLogs", {
        userId, date, minutes, skill:"Private topic", whatLearned:"Private note", createdAt:Date.now()
      });
    });
    const trackerId = await owner.mutation(api.trackers.create, {
      userId, name:"Private", color:"blue", cadence:"daily",
      fields:[{ key:"value", label:"Count", type:"number", target:5, weight:1, direction:"higher" }],
    });
    await owner.mutation(api.trackers.logEntry, {userId,trackerId,date,values:{value:0}});
    const stats = await owner.query(api.users.getStats, {userId, clientDate:date});
    expect(stats.streak).toEqual(1);
    expect(stats.totalDailyReports).toEqual(4);
    const month = await owner.query(api.reports.getCalendarData,{userId,year:2026,month:8});
    expect(month.daily["2026-09-13"]).toBeUndefined();
    const timeline = await readHistory(date, through=>owner.query(api.analytics.activity,{userId,through}));
    expect(timeline).toEqual(dates.slice(0,-1).map(d=>({
      date:d, report:true, minutes:d === date ? 42 : 0, trackers:d === date ? 1 : 0, practice:d === date,
    })));
    await expect(other.query(api.analytics.activity,{userId,through:date})).rejects.toThrow();
    await expect(store.query(api.analytics.activity,{userId,through:date})).rejects.toThrow();
    await expect(owner.query(api.analytics.activity,{userId,through:"2026-11-31"})).rejects.toThrow();
  });

  it("credits accepted assessments in local time without sending evidence or private tasks", async () => {
    const {learningProgress} = await import("../lib/learning-progress");
    const now = Date.now(), at = Date.parse("2026-09-15T01:30:00Z");
    const answer = {node:"a", scores:{mechanism:4, reasoning:4, application:4, limits:4}, support:"Independent",
      evidence:"Private evidence", task:"Private task"};
    const events = [
      {at:at-900000000,kind:"add",data:{nodes:[{id:"f",type:"field",title:"Physics"},
        {id:"a",type:"objective",title:"Private objective",parent:"f"}]}},
      {at:at-691200000,kind:"assess",id:"before",data:answer},
      {at,kind:"assess",id:"again",data:{...answer,transfer:true,task:"Other",evidence:"Response"}},
      {at:at+1,kind:"review",data:{attempt:"again",decision:"accept"}},
      {at:at+2,kind:"assess",id:"void",data:answer},
      {at:at+3,kind:"review",data:{attempt:"void",decision:"reject"}},
      {at:now+1,kind:"assess",id:"future",data:answer},
    ];
    const result = learningProgress({events},"America/New_York", now);
    expect(result).toEqual({
      days:[{date:"2026-09-06",attempts:1,passes:1},{date:"2026-09-14",attempts:1,passes:1}],
      mastered:1,demonstrated:1,fields:[{id:"f",title:"Physics",complete:1,total:1,level:4,
        study:{objective:null,due:0,reviewAt:at+30*86400000,activeAt:at}}],
    });
    expect(JSON.stringify(result)).not.toMatch(/Private|Response|Other/);
    expect(learningProgress({events:events.slice(0,3)},"UTC",now).demonstrated).toEqual(0);
  });
});

describe("Optional reviews", () => {
  it("keeps daily and weekly saves private unless their owner opts in", async () => {
    const {owner,other,userId,store} = await fixture();
    const daily = {userId,date,responses:{...entry,emotionalDrain:"A walk helped."}};
    const weekly = {userId,weekStartDate:"2026-09-14",responses:{notes:"Fieldwork"}};
    const jobs = () => store.run(ctx=>ctx.db.system.query("_scheduled_functions").collect());
    await owner.mutation(api.reports.submitDaily,daily);
    await owner.mutation(api.reports.submitWeekly,weekly);
    expect(await jobs()).toHaveLength(0);
    expect(await owner.query(api.reports.energyEntries,{userId})).toEqual([{date,note:"A walk helped."}]);
    await expect(other.query(api.reports.energyEntries,{userId})).rejects.toThrow();
    await expect(other.mutation(api.users.updateAnalysis,{userId,enabled:true})).rejects.toThrow();
    expect(await store.query(internal.aiInternal.backgroundEnabled,{userId})).toBe(false);
    await owner.mutation(api.users.updateAnalysis,{userId,enabled:true});
    expect(await store.query(internal.aiInternal.backgroundEnabled,{userId})).toBe(true);
    await owner.mutation(api.reports.submitDaily,daily);
    await owner.mutation(api.reports.submitWeekly,weekly);
    expect(await jobs()).toHaveLength(4);
    await owner.mutation(api.users.updateAnalysis,{userId,enabled:false});
    await owner.mutation(api.reports.submitDaily,daily);
    expect(await jobs()).toHaveLength(4);
    expect(await store.query(internal.aiInternal.backgroundEnabled,{userId})).toBe(false);
  });

  it("rejects an invalid or replaced practice before it can add to a streak",async()=>{
    const {owner,userId,store} = await fixture();
    const vizId=await store.run(ctx=>ctx.db.insert("visualizations",{userId,date,scenarios:[{title:"Scene",description:"Practice"}],
      completedIndexes:[],generatedAt:100}));
    const mark=(index,generatedAt=100)=>owner.mutation(api.visualizations.markCompleted,{vizId,index,generatedAt});
    await expect(mark(1)).rejects.toThrow();
    await expect(mark(-1)).rejects.toThrow();
    await expect(mark(0,99)).rejects.toThrow();
    expect((await owner.query(api.analytics.activity,{userId,through:date})).days).toEqual([]);
    await mark(0);
    await mark(0);
    expect((await owner.query(api.visualizations.getForDate,{userId,date})).completedIndexes).toEqual([0]);
  });
});

describe("Workspace search", () => {
  it("includes old notes and reviews, excludes other accounts, and verifies the selected session", async () => {
    const { owner, userId, other, peerId } = await fixture();
    await owner.mutation(api.reports.submitDaily,{userId,date,responses:entry});
    await owner.mutation(api.reports.submitWeekly,{userId,weekStartDate:"2026-09-14",responses:{notes:"Controller gains"}});
    await other.mutation(api.reports.submitDaily,{userId:peerId,date,responses:entry});
    const id=await owner.mutation(api.education.log,{
      userId, date:"2018-01-01", skill:"Controller course", whatLearned:"Overshoot", minutes:12,
    });
    const args={userId,through:date,text:"controller",first:true};
    const result=await owner.query(api.reports.findEntries,args);
    expect(result.hits.map(r=>r.kind)).toEqual(["daily","weekly"]);
    expect(result.previous).toBe("2018-01-01");
    const history=await owner.query(api.reports.findEntries,{...args,through:result.previous,first:false});
    expect(history.hits[0]).toMatchObject({kind:"note",title:"Controller course",href:"/reports/education?entry="+id});
    expect(history.previous).toBeNull();
    expect(await owner.query(api.education.session,{userId,entry:id})).toMatchObject({whatLearned:"Overshoot"});
    expect(await owner.query(api.education.session,{userId,entry:"invalid"})).toBeNull();
    expect(await other.query(api.education.session,{userId:peerId,entry:id})).toBeNull();
    await expect(other.query(api.education.session,{userId,entry:id})).rejects.toThrow();
    await expect(other.query(api.reports.findEntries,args)).rejects.toThrow();
  });
  it("searches the current revision and omits rejected evidence", async()=>{
    const {searchKnowledge}=await import("../lib/knowledge-search");
    const events=[
      {kind:"add",data:{nodes:[{id:"n",title:"Old title",context:"Limits"}]}},
      {kind:"edit",data:{id:"n",changes:{title:"Sequences"}}},
      {kind:"assess",id:"a",at:1,data:{node:"n",task:"Explain",evidence:"An unsupported claim"}},
      {kind:"assess",id:"b",at:2,data:{node:"n",task:"Explain",evidence:"An independent proof"}},
      {kind:"review",data:{attempt:"a",decision:"reject"}},
    ];
    const match=q=>searchKnowledge({events},q,"UTC");
    expect(match("claim")).toEqual([]);
    expect(match("old title")).toEqual([]);
    expect(match("independent")[0]).toMatchObject({kind:"evidence",title:"Sequences",href:"/learn?topic=n#pages"});
    expect(match("limits")[0]).toMatchObject({kind:"page",title:"Sequences"});
  });
});

describe("Report review context", () => {
  it("uses only this owner's exact week, notes and previous plan, including a month boundary", async () => {
    const { owner, other, userId, peerId } = await fixture();
    const weekly = { userId, start: "2026-08-31", weekly: true };
    await owner.mutation(api.reports.submitWeekly, {
      userId, weekStartDate:"2026-08-24", responses:{nextWeekPlan:"Explain delays."},
    });
    const trackerId = await owner.mutation(api.trackers.create, {
      userId, name:"Practice", color:"blue", cadence:"daily",
      fields:[{key:"attempts",label:"Attempts",type:"number",target:2,weight:1,direction:"higher"}],
    });
    for (const day of ["2026-08-30","2026-08-31","2026-09-01","2026-09-06","2026-09-07"]) {
      await owner.mutation(api.reports.submitDaily, {userId, date:day, responses:entry});
      await owner.mutation(api.education.log, {userId, date:day, topicId:"systems",skill:"Model",minutes:16,
        whatLearned:"a".repeat(320)});
      await owner.mutation(api.trackers.logEntry,{trackerId,userId,date:day, values:{attempts:1}});
    }
    await other.mutation(api.education.log, {userId:peerId,date:weekly.start,skill:"Peer",minutes:4,whatLearned:"Private"});
    await other.mutation(api.reports.submitDaily, {userId:peerId,date:weekly.start,responses:entry});
    const context = await owner.query(api.reports.reviewContext,weekly);
    expect(context).toMatchObject({previous:"2026-08-24",plan:"Explain delays.",trackers:3,loggedDays:3});
    const days = ["2026-08-31","2026-09-01","2026-09-06"];
    expect(context.daily.map(d=>d.date)).toEqual(days);
    expect(context.sessions.map(d=>d.date)).toEqual(days);
    expect(context.sessions.every(d=>d.topic==="systems" && d.text.length===300)).toBe(true);
    const daily = await owner.query(api.reports.reviewContext,{...weekly,weekly:false});
    expect(daily).toMatchObject({previous:"2026-08-30",plan:entry.tomorrowPlan,trackers:1,loggedDays:1,daily:[]});
    expect(daily.sessions.map(d=>d.date)).toEqual([weekly.start]);
    await expect(other.query(api.reports.reviewContext,weekly)).rejects.toThrow();
    await expect(owner.query(api.reports.reviewContext,{...weekly,start:"2026-09-31"})).rejects.toThrow();
  });
  it("guards weekly changes within a millisecond without losing optional answers", async () => {
    const {owner,userId} = await fixture();
    const week = {userId,weekStartDate:"2026-09-14"};
    const responses = {weekActivity:"Field notes",nextWeekPlan:"Test the model",
      peopleMetThisWeek:[{id:"a",name:"A",goalRelated:false,notes:"Example"}],weeklyGoals:["Walk"],
      emotionalDrain:"A long walk",problemsToSolve:[{id:"1",title:"Sample",solutions:"Trial"}],
      problemsSolvedThisWeek:["Result"],didAffirmations:false,legacy:{untouched:true}};
    const first = await owner.mutation(api.reports.submitWeekly,{...week,responses,expectedSubmittedAt:null});
    const update = {...week,responses:{...responses,weekActivity:"Edited"},expectedSubmittedAt:first.submittedAt};
    const second = await owner.mutation(api.reports.submitWeekly,update);
    expect(first.reportId).toBe(second.reportId);
    expect(second.submittedAt).toBe(first.submittedAt+1);
    await expect(owner.mutation(api.reports.submitWeekly,update)).rejects.toThrow(/changed/);
    await expect(owner.mutation(api.reports.submitWeekly,{...week,responses,expectedSubmittedAt:null})).rejects.toThrow(/changed/);
    expect((await owner.query(api.reports.getWeeklyReport,week)).responses).toEqual(update.responses);
  });
});

describe("Reflection and study across dates",()=>{
  it("separates missing answers and distinct days and enforces both edges of the comparison",async()=>{
    const {owner,userId,peerId,other}=await fixture();
    const person={name:"Taylor",notes:"A method"};
    const current={userId,today:date,days:7};
    for (const [d,related] of [["2026-09-01",null],["2026-09-02",null],["2026-09-08",null],
      ["2026-09-09",true],["2026-09-15",false],["2026-09-16",true]]) {
      await owner.mutation(api.reports.submitDaily,{userId,date:d,responses:{
        ...entry,peopleMetToday:[{...person,goalRelated:related}],
        emotionalDrain:d===date?"Study":"",problemsSolvedToday:d===date?["Read the gauge."]:[],
      }});
    }
    for(const [d,minutes] of [["2026-09-09",12],["2026-09-09",19],["2026-09-10",10],["2026-09-08",12]]) {
      await owner.mutation(api.education.log,{userId,date:d,minutes,skill:"Model",whatLearned:"Testing"});
    }
    await other.mutation(api.education.log,{userId:peerId,date,minutes:14,skill:"Peer"});
    const testGift = {userId,date,text:"Shared a book."};
    const gift=await owner.mutation(api.giving.add,testGift);
    await owner.mutation(api.giving.add,{...testGift,text:"Shared feedback."});
    const p=await owner.query(api.reports.patterns,current);
    expect(p.current).toEqual({reports:2,people:2,energy:1,giving:1,problems:1,both:1,study:2});
    expect(p.prior).toMatchObject({reports:2,people:2,study:1,both:1,energy:0,giving:0});
    expect(p.trend).toHaveLength(7);
    expect(p.trend.at(-1)).toEqual({date,reported:2,studied:2});
    expect(p.pairs).toMatchObject([{date:"2026-09-09",title:"Model",minutes:31}]);
    const people=await owner.query(api.reports.getPeopleInsights,{userId,today:date});
    expect(people.recentPeople.map(x=>x.date)).toEqual([date,"2026-09-09"]);
    expect(people.allPeople[0]).toMatchObject({count:5,answered:2,goalRelatedCount:1,goalAlignmentPct:50});
    const incomplete=await owner.query(api.reports.getPeopleInsights,{userId,today:"2026-09-08"});
    expect(incomplete.allPeople[0].goalAlignmentPct).toBeNull();
    expect(await owner.query(api.problems.solvedNotes,{userId})).toEqual([{date,notes:["Read the gauge."]}]);
    await expect(other.query(api.problems.solvedNotes,{userId})).rejects.toThrow();
    await expect(other.query(api.reports.patterns,current)).rejects.toThrow();
    await expect(other.query(api.reports.getPeopleInsights,{userId,today:date})).rejects.toThrow();
    await expect(other.mutation(api.giving.remove,{id:gift})).rejects.toThrow();
    await owner.mutation(api.giving.updateText,{id:gift,text:"Shared two.",expectedText:testGift.text});
    await expect(owner.mutation(api.giving.remove,{id:gift,expectedText:testGift.text})).rejects.toThrow();
    expect((await owner.query(api.giving.listByDate,{userId,date}))[0].text).toBe("Shared two.");
    await owner.mutation(api.giving.remove,{id:gift,expectedText:"Shared two."});
    expect(await owner.query(api.giving.listByDate,{userId,date})).toHaveLength(1);
  });
});

describe("Trackers and goals at calendar boundaries",()=>{
  const tracker=(userId,cadence="daily")=>({userId,name:"Reading",color:"sky",cadence,
    fields:[{key:"pages",label:"Pages",type:"number",target:10,weight:1,direction:"higher"}]});
  it("keeps Sunday separate from Monday and edits this week's existing entry on Tuesday",async()=>{
    const {owner,userId}=await fixture();
    const trackerId=await owner.mutation(api.trackers.create,tracker(userId,"weekly"));
    const log=(date,pages,period=true)=>owner.mutation(api.trackers.logEntry,{userId,trackerId,date,period,values:{pages}});
    const sunday=await log("2026-09-13",4);
    const query={userId,date};
    expect((await owner.query(api.trackers.getDueToday,query))[0]).toMatchObject({cadence:"weekly",done:false});
    const monday=await log("2026-09-14",0);
    expect(monday).not.toBe(sunday);
    expect(await log(date,7)).toBe(monday);
    expect(await owner.query(api.trackers.getEntry,{trackerId,date,period:true})).toMatchObject({date:"2026-09-14",values:{pages:7}});
    expect(await owner.query(api.trackers.getEntry,{trackerId,date})).toBeNull();
    expect((await owner.query(api.trackers.getTodayChecklist,query))[0]).toMatchObject({done:true,streak:2});
    expect((await owner.query(api.trackers.getDueToday,query))[0]).toMatchObject({done:true,values:{pages:7}});
    expect(await log(date,9,false)).not.toBe(monday);
    expect((await owner.query(api.trackers.getOverview,{userId})).trackers[0].streak).toBe(2);
  });
  it("rejects blanks, retains zero and uses non-overlapping score periods",async()=>{
    const {owner,userId}=await fixture();
    const trackerId=await owner.mutation(api.trackers.create,tracker(userId));
    const log=(day,values)=>owner.mutation(api.trackers.logEntry,{userId,trackerId,date:day,values});
    for(const values of [{},{pages:""},{garbage:1}])await expect(log(date,values)).rejects.toThrow();
    await log("2026-09-01",{pages:10});
    await log("2026-09-02",{pages:6});
    await log(date,{pages:0});
    const t=(await owner.query(api.trackers.getOverview,{userId})).trackers[0];
    expect(t).toMatchObject({score:30,previousScore:100,trend:-70,samples:2});
    const series=await owner.query(api.trackers.getSeries,{userId,days:180});
    expect(series.series).toHaveLength(180);
    expect(series.series.at(-1).composite).toBe(30);
    expect(series.series.at(-15).composite).toBe(100);
  });
  it("keeps a goal in its calendar week through the year boundary and revision changes",async()=>{
    const {owner,userId,other}=await fixture();
    const title="Read the original paper";
    const goalId=await owner.mutation(api.goals.add,{userId,title,category:"weekly",periodKey:"2026-12-28"});
    await owner.mutation(api.goals.toggle,{goalId,completed:true});
    await owner.mutation(api.goals.toggle,{goalId,completed:true});
    const summary=await owner.query(api.goals.getCurrentSummary,{userId,today:"2027-01-03"});
    expect(summary.weekly).toMatchObject({completed:1,total:1,periodKey:"2026-12-28"});
    expect(summary.quarterly.periodKey).toBe("2027-Q1");
    const reference=(start,weekly)=>owner.query(api.reports.reviewContext,{userId,start,weekly});
    expect((await reference("2027-01-03",false)).goals).toEqual([{id:goalId,title,done:true}]);
    expect((await reference("2026-12-28",true)).goals).toHaveLength(1);
    expect((await reference("2027-01-04",false)).goals).toHaveLength(0);
    await expect(other.mutation(api.goals.toggle,{goalId})).rejects.toThrow();
    await owner.mutation(api.goals.updateTitle,{goalId,title:"Revised",expectedTitle:title});
    await expect(owner.mutation(api.goals.remove,{goalId,expectedTitle:title})).rejects.toThrow();
    await owner.mutation(api.goals.remove,{goalId,expectedTitle:"Revised"});
  });
});

describe("Check-ins and measured trends",()=>{
 it("preserves independent edits and compares only changed answers",async()=>{
    const {owner,userId,other}=await fixture();
    const args={userId,date};
    const update=fields=>owner.mutation(api.health.upsert,{...args,...fields});
    await update({energy:4,expected:{}});
    await update({sleepHours:7.5,weight:70,expected:{}});
    await update({energy:7,expected:{energy:4}});
    await expect(update({energy:5,expected:{energy:4}})).rejects.toThrow(/changed/);
    await update({clear:["weight"],expected:{weight:70}});
    const value=await owner.query(api.health.getForDate,args);
    expect(value).toMatchObject({energy:7,sleepHours:7.5});
    expect(value).not.toHaveProperty("weight");
    await expect(update({clear:["userId"]})).rejects.toThrow(/Unknown/);
    await expect(update({clear:["energy","sleepHours"]})).rejects.toThrow(/at least one/);
    for(const invalid of [{sleepHours:25},{exerciseMinutes:-1},{mood:0},{mood:1.9},{date:"2026-02-30",notes:"bad"}]){
      await expect(update(invalid)).rejects.toThrow();
    }
    await expect(other.mutation(api.health.upsert,{...args,energy:10})).rejects.toThrow(/Unauthorized/);
    expect(await other.query(api.health.getForDate,args)).toBeNull();
 });
 it("distinguishes unreported amounts from explicit zero and never backfills current progress",async()=>{
    const {owner,userId}=await fixture();
    const series=async()=>owner.query(api.lifeScore.getSeries,{userId,days:2});
    const current=async()=>owner.query(api.lifeScore.getCurrent,{userId,windowDays:1});
    const area=async key=>(await current()).areas.find(a=>a.key===key);
    expect((await current()).composite).toBeNull();
    expect((await current()).areas.every(a=>a.needsData)).toBe(true);
    await owner.mutation(api.finances.upsert,{userId,date,income:100});
    expect((await area("finance")).needsData).toBe(true);
    await owner.mutation(api.finances.upsert,{userId,date,spending:0});
    expect((await area("finance")).factors).toContainEqual({label:"Savings rate",value:"100%"});
    await owner.mutation(api.finances.upsert,{userId,date,saved:0});
    expect((await area("finance")).factors).toContainEqual({label:"Savings rate",value:"0%"});
    await owner.mutation(api.health.upsert,{userId,date,notes:"Went outside"});
    expect((await area("health")).needsData).toBe(true);
    await owner.mutation(api.health.upsert,{userId,date,energy:9});
    expect(await area("health")).toMatchObject({score:90,needsData:false,trend:null});
    await owner.mutation(api.health.upsert,{userId,date,exerciseMinutes:0});
    expect((await area("health")).score).toBeLessThan(90);
    await owner.mutation(api.health.upsert,{userId,date:"2026-09-14",water:8});
    expect(await owner.query(api.health.getRecent,{userId,days:1})).toHaveLength(1);
    expect((await area("health")).trend).toBeLessThan(0);
    const [previous,today]=await series();
    expect(previous).toMatchObject({date:"2026-09-14",health:100,goals:null,finance:null,progress:null});
    expect(today.finance).not.toBeNull();
    expect(today.health).toBeLessThan(100);
 });
});

describe("Practice, projects and learning stay connected",()=>{
 it("retains a study session after a plan is removed, scopes relationships and keeps the current goal",async()=>{
   const {owner,userId,peerId,other}=await fixture();
   const details={title:"Teach sampling theory",periodKey:"2026-09-14",category:"weekly"};
   const goal=await owner.mutation(api.goals.add,{...details,userId});
   const foreign=await other.mutation(api.goals.add,{...details,userId:peerId});
   const subject={userId,type:"skill",title:"Sampling"};
   await expect(owner.mutation(api.growth.add,{...subject,linkedGoalId:foreign})).rejects.toThrow();
   const growth=await owner.mutation(api.growth.add,{...subject,linkedGoalId:goal});
   expect(await owner.query(api.goals.forLinks,{userId,day:date})).toMatchObject([{_id:goal,current:true}]);
   await expect(other.query(api.goals.forLinks,{userId,day:date})).rejects.toThrow();
   const session={userId,date,skill:"Sampling",minutes:14,whatLearned:"Compare one finite population."};
   await expect(other.mutation(api.education.log,{...session,userId:peerId,linkedGrowthId:growth})).rejects.toThrow();
   await expect(owner.mutation(api.education.log,{...session,linkedGoalId:foreign})).rejects.toThrow();
   const id=await owner.mutation(api.education.log,{...session,linkedGrowthId:growth,linkedGoalId:goal});
   const [item]=await owner.query(api.growth.list,{userId});
   expect(item.practice).toMatchObject({minutes:14,sessions:1,latest:id});
   const calendar=await owner.query(api.reports.getCalendarData,{userId,year:2026,month:8});
   expect(calendar.study[date]).toBe(1);
   expect(calendar.daily[date]).toBeUndefined();
   await owner.mutation(api.growth.update,{id:growth,status:"achieved",expectedUpdatedAt:item.updatedAt});
   await expect(owner.mutation(api.growth.remove,{id:growth,expectedUpdatedAt:item.updatedAt})).rejects.toThrow();
   expect((await owner.query(api.growth.list,{userId}))[0].progress).toBe(100);
   await owner.mutation(api.growth.remove,{id:growth});
   expect((await owner.query(api.education.getForDate,{userId,date}))[0]._id).toBe(id);
 });
 it("updates percentages once per revision, restores archives and keeps update history",async()=>{
   const {owner,userId,other}=await fixture();
   const id=await owner.mutation(api.projects.create,{userId,title:"First trial",status:"planning",dueDate:date});
   const open=()=>owner.query(api.projects.get,{projectId:id});
   const {project}=await open();
   expect(await other.query(api.projects.get,{projectId:id})).toBeNull();
   const entry={userId,projectId:id,date,progress:25,hoursSpent:2,note:"Built the first module.",expectedUpdatedAt:project.updatedAt};
   await expect(owner.mutation(api.projects.addUpdate,{...entry,progress:-1})).rejects.toThrow();
   await owner.mutation(api.projects.addUpdate,entry);
   await expect(owner.mutation(api.projects.addUpdate,entry)).rejects.toThrow();
   expect((await open()).project).toMatchObject({status:"active",progress:25});
   await owner.mutation(api.projects.update,{projectId:id,archived:true});
   expect(await owner.query(api.projects.list,{userId})).toHaveLength(0);
   await expect(owner.mutation(api.projects.addUpdate,{userId,projectId:id,date,progress:40})).rejects.toThrow();
   await owner.mutation(api.projects.update,{projectId:id,archived:false,dueDate:""});
   const restored=await open();
   expect(restored.project.dueDate).toBeUndefined();
   expect(restored.updates).toHaveLength(1);
   await owner.mutation(api.projects.addUpdate,{userId,projectId:id,date,progress:100});
   expect((await open()).project.status).toBe("done");
   await expect(owner.mutation(api.projects.remove,{projectId:id,expectedUpdatedAt:restored.project.updatedAt})).rejects.toThrow();
   expect((await open()).updates).toHaveLength(2);
 });
});

describe("Daily practice",()=>{
 it("keeps the intended checked state across retries and a snapshot of the recorded day",async()=>{
  const {owner,userId,other}=await fixture();
  const first=await owner.mutation(api.rituals.add,{userId,title:"Stretch"});
  const second=await owner.mutation(api.rituals.add,{userId,title:"Read"});
  const order={orderedIds:[second,first],expectedOrder:[first,second]};
  await owner.mutation(api.rituals.reorder,order);
  await expect(owner.mutation(api.rituals.reorder,order)).rejects.toThrow();
  const query={userId,date};
  const action={...query,ritualId:first,completed:true};
  await owner.mutation(api.rituals.toggle,action);
  await owner.mutation(api.rituals.toggle,action);
  await expect(other.mutation(api.rituals.toggle,action)).rejects.toThrow();
  await owner.mutation(api.rituals.update,{ritualId:first,title:"Walk",expectedTitle:"Stretch"});
  await expect(owner.mutation(api.rituals.remove,{ritualId:first,expectedTitle:"Stretch"})).rejects.toThrow();
  await owner.mutation(api.rituals.remove,{ritualId:first,expectedTitle:"Walk"});
  const saved=await owner.query(api.rituals.getLog,query);
  expect(saved.items.map(i=>i.title)).toEqual(["Read","Stretch"]);
  expect(saved.completedIds).toEqual([first]);
  expect((await owner.query(api.rituals.getCalendarData,{userId,year:2026,month:8}))[date]).toEqual({total:2,completed:1});
 });
 it("pins without changing provenance and records a finished round only once",async()=>{
  const {owner,userId,other}=await fixture();
  const text="I can revise my explanation.";
  const id=await owner.mutation(api.affirmations.add,{userId,text,source:"ai"});
  await owner.mutation(api.affirmations.pin,{id,pinned:true});
  await expect(other.mutation(api.affirmations.pin,{id,pinned:false})).rejects.toThrow();
  expect((await owner.query(api.affirmations.list,{userId}))[0]).toMatchObject({text,pinned:true,source:"ai"});
  await owner.mutation(api.affirmations.updateText,{id,expectedText:text,text:"I ask a precise question."});
  await expect(owner.mutation(api.affirmations.remove,{id,expectedText:text})).rejects.toThrow();
  await owner.mutation(api.affirmations.recordRound,{userId,date,expectedRounds:0});
  await owner.mutation(api.affirmations.recordRound,{userId,date,expectedRounds:0});
  expect((await owner.query(api.affirmations.getTodaySession,{userId,date})).rounds).toBe(1);
 });
});


describe("Rehearsal and legacy goals", () => {
  it("copies legacy goals once without discarding the original goal, date or status", async () => {
    const { owner, userId, store } = await fixture();
    const data = {
      userId,
      title: "Study recitation",
      category: "lifelong",
      periodKey: "all",
      completed: true,
      createdAt: 102,
    };
    const id = await store.run((ctx) => ctx.db.insert("goals", data));
    expect(await owner.mutation(api.users.migrateLifelongGoals, { userId })).toEqual({ migrated: 1 });
    expect(await owner.mutation(api.users.migrateLifelongGoals, { userId })).toEqual({ migrated: 0 });
    expect(await store.run((ctx) => ctx.db.get(id))).toMatchObject(data);
    expect(await owner.query(api.dreams.list, { userId })).toMatchObject([
      { title: data.title, createdAt: data.createdAt },
    ]);
    expect(await owner.query(api.goals.forLinks, { userId, day: date })).toEqual([]);
  });
  it("records personal practice once without a model and protects it during guided changes", async () => {
    const { owner, other, userId, peerId, store } = await fixture();
    const title = "Teach a class";
    const category = "other";
    await expect(owner.mutation(api.dreams.add, { userId, category, title: " " })).rejects.toThrow();
    const dreamId = await owner.mutation(api.dreams.add, { userId, category, title });
    const args = { dreamId, userId, date, expectedTitle: title };
    await expect(other.mutation(api.visualizations.rehearse, args)).rejects.toThrow();
    await expect(other.mutation(api.visualizations.rehearse, { ...args, userId: peerId })).rejects.toThrow();
    await expect(
      owner.mutation(api.visualizations.rehearse, { ...args, date: "2027-02-29" }),
    ).rejects.toThrow();
    await owner.mutation(api.visualizations.rehearse, args);
    await owner.mutation(api.visualizations.rehearse, args);
    const read = () => owner.query(api.visualizations.getForDate, { userId, date });
    const viz = await read();
    expect(viz.rehearsals).toEqual([{ dreamId, title }]);
    expect(viz.completedIndexes).toEqual([]);
    expect((await owner.query(api.analytics.activity, { userId, through: date })).days).toMatchObject([
      { date, practice: true },
    ]);
    const replace = (expectedGeneration, expectedCompletions) =>
      store.mutation(internal.aiInternal.saveVisualizationScenarios, {
        userId,
        date,
        expectedGeneration,
        expectedCompletions,
        scenarios: [{ title: "A guided scene", description: "A rehearsal" }],
      });
    await replace(0, 0);
    const generatedAt = (await read()).generatedAt;
    await expect(replace(0, 0)).rejects.toThrow();
    await owner.mutation(api.visualizations.markCompleted, { vizId: viz._id, index: 0, generatedAt });
    await expect(replace(generatedAt, 0)).rejects.toThrow();
    await replace(generatedAt, 1);
    expect((await read()).completedIndexes).toEqual([]);
    expect((await read()).generatedAt).toBeGreaterThan(generatedAt);
    await owner.mutation(api.dreams.updateTitle, {
      dreamId,
      expectedTitle: title,
      title: "Teach at a conference",
      category: "relationships",
    });
    await expect(owner.mutation(api.dreams.remove, { dreamId, expectedTitle: title })).rejects.toThrow();
    await expect(
      owner.mutation(api.visualizations.rehearse, { ...args, date: "2026-09-16" }),
    ).rejects.toThrow();
    await owner.mutation(api.dreams.remove, { dreamId, expectedTitle: "Teach at a conference" });
    expect((await read()).rehearsals).toEqual([{ dreamId, title }]);
  });
});

describe("Writing preferences and readings", () => {
  it("retains custom instructions through preset changes and rejects stale saves", async () => {
    const { owner, userId, other } = await fixture();
    const expected = {
      affirmationStyle: "grateful",
      affirmationCustomInstructions: "",
      visualizationStyle: "cinematic",
      visualizationCustomInstructions: "",
    };
    const custom = {
      ...expected,
      affirmationStyle: "custom",
      affirmationCustomInstructions: "Write a short, literal statement.",
    };
    const set = (patch) => owner.mutation(api.users.updateStyles, { userId, ...patch });
    await set({ ...custom, expected });
    await expect(other.mutation(api.users.updateStyles, { userId, ...expected })).rejects.toThrow();
    await expect(set({ visualizationStyle: "athletic", expected })).rejects.toThrow();
    await set({ affirmationStyle: "identity", expected: custom });
    const current = await owner.query(api.users.current, {});
    expect(current).toMatchObject({ ...custom, affirmationStyle: "identity" });
  });
  it("lists only this account’s past readings and an earlier activity, and protects new generations", async () => {
    const { owner, other, userId, peerId, store } = await fixture();
    const day = "2026-09-14";
    const story = { title: "Practice", principle: "Focus", story: "Read a paragraph." };
    const save = (who, expectedGeneration = 0) =>
      store.mutation(internal.aiInternal.saveInspiration, {
        userId: who,
        date: day,
        expectedGeneration,
        stories: [story],
      });
    await save(peerId);
    await other.mutation(api.reports.submitDaily, { userId: peerId, date: day, responses: entry });
    const read = () => owner.query(api.aiInternal.inspirationContext, { userId, today: date });
    expect(await read()).toEqual({ dates: [], past: null });
    await expect(other.query(api.aiInternal.inspirationContext, { userId, today: date })).rejects.toThrow();
    await save(userId);
    await expect(save(userId)).rejects.toThrow();
    await owner.mutation(api.reports.submitDaily, { userId, date: day, responses: entry });
    await owner.mutation(api.reports.submitDaily, {
      userId,
      date,
      responses: { ...entry, dayActivity: "Today" },
    });
    expect(await read()).toEqual({ dates: [day], past: { date: day, text: entry.dayActivity } });
  });
});

describe("Account administration", () => {
  it("limits profile details, bars self-demotion and rejects a stale confirmation", async () => {
    const { store, owner, other, userId, peerId } = await fixture();
    const plan = { targetUserId:peerId, plan:"pro", expected:"free" };
    const role = { targetUserId:peerId, role:"admin", expected:"user" };
    expect(await owner.query(api.users.listAll, {})).toBeNull();
    await expect(owner.mutation(api.users.adminUpdatePlan, plan)).rejects.toThrow();
    await expect(owner.mutation(api.users.adminUpdateRole, role)).rejects.toThrow();
    await store.run(async ctx => {
      await ctx.db.patch("users", userId, { role:"admin" });
      await ctx.db.patch("users", peerId, { bio:"Only for the member" });
    });
    const directory = await owner.query(api.users.listAll, {});
    expect(directory.find(entry => entry._id === peerId)).toEqual({
      _id:peerId, name:"Peer", email:"peer@example.test", plan:"free", role:"user",
    });
    await expect(owner.mutation(api.users.adminUpdateRole, {
      targetUserId:userId, role:"user", expected:"admin",
    })).rejects.toThrow();
    await owner.mutation(api.users.adminUpdatePlan, plan);
    await owner.mutation(api.users.adminUpdateRole, role);
    await expect(owner.mutation(api.users.adminUpdateRole, role)).rejects.toThrow();
    await expect(owner.mutation(api.users.adminUpdatePlan, { ...plan, plan:"unlimited" })).rejects.toThrow();
    await owner.mutation(api.users.adminUpdateRole, { targetUserId:peerId, role:"user", expected:"admin" });
    expect(await other.query(api.users.listAll, {})).toBeNull();
    expect(await other.query(api.users.current, {})).toMatchObject({
      bio:"Only for the member", role:"user", plan:"pro",
    });
  });
});

// Exercise real Convex functions with the in-memory Convex runtime. No production
// account, mail service, scheduled AI call or remote database is used.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { convexTest } from "convex-test";
import { accountFactory } from "./identity";
import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";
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
  });
});

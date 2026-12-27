// Exercise real Convex functions with the in-memory Convex runtime. No production
// account, mail service, scheduled AI call or remote database is used.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
const modules = import.meta.glob("../convex/**/*.*s");
const fixture = async () => {
  const store = convexTest(schema, modules);
  const owner = store.withIdentity({ subject: "test-owner" });
  const other = store.withIdentity({ subject: "test-peer" });
  const userId = await owner.mutation(api.users.getOrCreate, {
    name: "Learner",
    email: "learner@example.test",
  });
  const peerId = await other.mutation(api.users.getOrCreate, { name: "Peer", email: "peer@example.test" });
  return { store, owner, other, userId, peerId };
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
    const { store, owner, userId } = await fixture();
    const query = { userId, date };
    expect(await owner.query(api.reports.getDailyReport, query)).toBeNull();
    const id = await owner.mutation(api.reports.submitDaily, { ...query, responses: entry });
    const anotherSession = store.withIdentity({ subject: "test-owner" });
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

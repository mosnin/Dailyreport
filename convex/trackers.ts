import { changedAnswers, type CheckIn } from "../lib/checkIn";
import { validationIssue } from "../lib/trackerDesign";
import { revision } from "../lib/practice";
import { FIELD } from "../lib/trackerFields";
import { isDay } from "../lib/progress";
import { goalPeriods } from "../lib/periods";
import { scoreEntry, trackerIssue, hasTrackerData } from "../lib/trackers";
import { requireOwner } from "./ownership";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Id, Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const DAY = 86400000;
const dayStr = (ms: number) => new Date(ms).toISOString().split("T")[0];

// Convert local calendar days to UTC noon before applying whole-day windows.
// A recorded date stays on that day across midnight and DST transitions.
function referenceDay(timeZone?: string) {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(new Date());
      const d = Object.fromEntries(parts.map((p) => [p.type, p.value]));
      return Date.UTC(+d.year, +d.month - 1, +d.day, 12);
    } catch {
      // A missing or retired zone on an older profile falls back to UTC.
    }
  }
  return Date.now();
}

// ── Scoring ────────────────────────────────────────────────────────────────

function currentScore(entries: Doc<"trackerEntries">[], cadence: string, endMs: number) {
  const windowDays = cadence === "weekly" ? 56 : 14;
  const startStr = dayStr(endMs - (windowDays - 1) * DAY);
  const endStr = dayStr(endMs);
  const recent = entries.filter(
    (e) => e.scored !== false && e.date >= startStr && e.date <= endStr && hasTrackerData(e.values),
  );
  if (recent.length === 0) return { score: 0, needsData: true, samples: 0 };
  const avg = recent.reduce((a, e) => a + e.score, 0) / recent.length;
  return { score: Math.round(clamp(avg)), needsData: false, samples: recent.length };
}

// Consecutive-period logging streak ending at `endMs`. The current period can be
// unlogged without breaking the streak yet (grace), so the count only drops once
// a whole day/week is missed.
function computeStreak(entries: Doc<"trackerEntries">[], cadence: string, endMs: number) {
  if (entries.length === 0) return 0;
  const end = dayStr(endMs);
  const weekly = cadence === "weekly";
  const period = (day: string) => (weekly ? goalPeriods(day).weekly : day);
  const dates = new Set(
    entries
      .filter((e) => isDay(e.date) && e.date <= end && hasTrackerData(e.values))
      .map((e) => period(e.date)),
  );
  const step = weekly ? 7 * DAY : DAY;
  let cursor = Date.parse(period(end) + "T12:00:00Z");
  if (!dates.has(dayStr(cursor))) cursor -= step;
  let streak = 0;
  while (dates.has(dayStr(cursor))) {
    streak++;
    cursor -= step;
  }
  return streak;
}

// ── CRUD ─────────────────────────────────────────────────────────────────

export const list = query({
  args: { userId: v.id("users"), includeArchived: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];
    const rows = await ctx.db
      .query("trackers")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    const filtered = args.includeArchived ? rows : rows.filter((r) => !r.archived);
    return filtered.sort((a, b) => a.order - b.order);
  },
});

export const get = query({
  args: { trackerId: v.id("trackers") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const tracker = await ctx.db.get(args.trackerId);
    if (!tracker) return null;
    const user = await ctx.db.get(tracker.userId);
    if (!user || user.authId !== identity.subject) return null;
    return tracker;
  },
});

export const create = mutation({
  args: {
    userId: v.id("users"),
    name: v.string(),
    color: v.string(),
    description: v.optional(v.string()),
    cadence: v.union(v.literal("daily"), v.literal("weekly")),
    fields: v.array(FIELD),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    const issue = validationIssue(args);
    if (issue) throw Error(issue);
    const existing = await ctx.db
      .query("trackers")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();
    const now = Date.now();
    return ctx.db.insert("trackers", {
      userId: args.userId,
      name: args.name,
      color: args.color,
      description: args.description,
      cadence: args.cadence,
      fields: args.fields,
      order: existing.length,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    trackerId: v.id("trackers"),
    name: v.optional(v.string()),
    color: v.optional(v.string()),
    description: v.optional(v.string()),
    cadence: v.optional(v.union(v.literal("daily"), v.literal("weekly"))),
    fields: v.optional(v.array(FIELD)),
    archived: v.optional(v.boolean()),
    expectedUpdatedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const tracker = await ctx.db.get(args.trackerId);
    if (!tracker) throw Error("Tracker unavailable.");
    await requireOwner(ctx, tracker.userId);
    const { trackerId, expectedUpdatedAt, ...patch } = args;
    const updatedAt = revision(tracker.updatedAt, expectedUpdatedAt);
    if (patch.fields || patch.name !== undefined) {
      const issue = validationIssue({ ...tracker, ...patch }, tracker);
      if (issue) throw Error(issue);
    }
    const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
    await ctx.db.patch(trackerId, { ...clean, updatedAt });
  },
});

export const remove = mutation({
  args: { trackerId: v.id("trackers"), expectedUpdatedAt: v.number() },
  handler: async (ctx, args) => {
    const tracker = await ctx.db.get(args.trackerId);
    if (!tracker) return;
    await requireOwner(ctx, tracker.userId);
    revision(tracker.updatedAt, args.expectedUpdatedAt);
    if (!tracker.archived) throw Error("Archive the tracker before deleting it.");
    const entries = await ctx.db
      .query("trackerEntries")
      .withIndex("by_tracker_date", (q) => q.eq("trackerId", args.trackerId))
      .collect();
    for (const e of entries) await ctx.db.delete(e._id);
    await ctx.db.delete(args.trackerId);
  },
});

// ── Entries ────────────────────────────────────────────────────────────────

// A weekly check-in edits the latest record in that calendar week. Keep its
// original date. Explicit dated entries (including MCP) still address one day.
async function periodEntry(
  ctx: QueryCtx | MutationCtx,
  tracker: Doc<"trackers">,
  date: string,
  period = false,
) {
  const start = period && tracker.cadence === "weekly" ? goalPeriods(date).weekly : date;
  return ctx.db
    .query("trackerEntries")
    .withIndex("by_tracker_date", (q) => q.eq("trackerId", tracker._id).gte("date", start).lte("date", date))
    .order("desc")
    .first();
}

export async function saveTrackerEntry(
  ctx: MutationCtx,
  tracker: Doc<"trackers">,
  args: {
    userId: Id<"users">;
    trackerId: Id<"trackers">;
    date: string;
    values: Record<string, unknown>;
    merge?: boolean;
    period?: boolean;
    expected?: CheckIn;
  },
) {
  if (!isDay(args.date) || tracker.archived) throw Error("Choose an active tracker and date.");
  if (
    !args.values ||
    typeof args.values !== "object" ||
    Array.isArray(args.values) ||
    Object.keys(args.values).some((k) => !tracker.fields.some((f) => f.key === k))
  )
    throw Error("Use the specified tracker fields.");
  const existing = await periodEntry(ctx, tracker, args.date, args.period);
  if (args.expected) {
    const live = {
      date: existing?.date ?? args.date,
      trackerUpdatedAt: tracker.updatedAt,
      values: existing?.values ?? {},
    };
    const base = args.expected.values;
    if (
      !args.merge ||
      !base ||
      typeof base !== "object" ||
      Array.isArray(base) ||
      Object.keys(args.values).some((k) => !Object.hasOwn(base, k)) ||
      changedAnswers(args.expected, live, args.values).length
    )
      throw Error("Tracker entry changed. Review the saved values.");
  }
  const values = args.merge ? { ...existing?.values, ...args.values } : args.values;
  if (!tracker.fields.some((f) => hasTrackerData({ value: values[f.key] })))
    throw Error("Enter at least one value.");
  const error = trackerIssue(tracker.fields, args.values);
  if (error) throw Error(error);
  const computed = scoreEntry(tracker.fields, values);
  const scored = computed !== null;
  const score = computed ?? 0;
  if (existing) {
    await ctx.db.patch(existing._id, { values, score, scored });
    return existing._id;
  }
  return ctx.db.insert("trackerEntries", {
    userId: args.userId,
    trackerId: args.trackerId,
    date: args.date,
    values,
    score,
    scored,
    createdAt: Date.now(),
  });
}

export const logEntry = mutation({
  args: {
    userId: v.id("users"),
    trackerId: v.id("trackers"),
    date: v.string(),
    values: v.any(),
    merge: v.optional(v.boolean()),
    period: v.optional(v.boolean()),
    expected: v.optional(
      v.object({
        date: v.string(),
        trackerUpdatedAt: v.number(),
        values: v.any(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    const tracker = await ctx.db.get(args.trackerId);
    if (!tracker || tracker.userId !== args.userId) throw new Error("Forbidden");
    return saveTrackerEntry(ctx, tracker, args);
  },
});

export const getEntry = query({
  args: { trackerId: v.id("trackers"), date: v.string(), period: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const tracker = await ctx.db.get(args.trackerId);
    if (!tracker) return null;
    const user = await ctx.db.get(tracker.userId);
    if (!user || user.authId !== identity.subject) return null;
    return periodEntry(ctx, tracker, args.date, args.period);
  },
});

export const getEntries = query({
  args: { trackerId: v.id("trackers"), days: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const tracker = await ctx.db.get(args.trackerId);
    if (!tracker) return [];
    const user = await ctx.db.get(tracker.userId);
    if (!user || user.authId !== identity.subject) return [];
    const days = Math.min(args.days ?? 60, 365);
    const through = referenceDay(user.timezone);
    const cutoff = dayStr(through - (days - 1) * DAY);
    const rows = await ctx.db
      .query("trackerEntries")
      .withIndex("by_tracker_date", (q) =>
        q.eq("trackerId", args.trackerId).gte("date", cutoff).lte("date", dayStr(through)),
      )
      .collect();
    return rows.filter((e) => hasTrackerData(e.values)).sort((a, b) => a.date.localeCompare(b.date));
  },
});

// History is independent of the current score window. Each tracker has one
// entry per date. Fetch one date beyond the page as the inclusive cursor.
export const history = query({
  args: { trackerId: v.id("trackers"), through: v.string() },
  handler: async (ctx, { trackerId, through }) => {
    const tracker = await ctx.db.get(trackerId);
    if (!tracker || !isDay(through)) return { rows: [], next: null };
    await requireOwner(ctx, tracker.userId);
    const page = await ctx.db
      .query("trackerEntries")
      .withIndex("by_tracker_date", (q) => q.eq("trackerId", trackerId).lte("date", through))
      .order("desc")
      .take(13);
    return { rows: page.slice(0, 12), next: page[12]?.date ?? null };
  },
});

// Overview for the hub + dashboard: every tracker with its current score + composite.
export async function trackerOverview(ctx: QueryCtx, args: { userId: Id<"users">; timeZone?: string }) {
  const trackers = (
    await ctx.db
      .query("trackers")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect()
  )
    .filter((t) => !t.archived)
    .sort((a, b) => a.order - b.order);

  const now = referenceDay(args.timeZone);
  const items = [];
  const present: number[] = [];
  for (const t of trackers) {
    const entries = await ctx.db
      .query("trackerEntries")
      .withIndex("by_tracker_date", (q) => q.eq("trackerId", t._id))
      .collect();
    const cur = currentScore(entries, t.cadence, now);
    const prev = currentScore(entries, t.cadence, now - (t.cadence === "weekly" ? 56 : 14) * DAY);
    const lastEntry = entries.reduce((m, e) => (e.date > m ? e.date : m), "");
    const scored = t.fields.some((f) => (f.weight ?? 0) > 0);
    if (scored && !cur.needsData) present.push(cur.score);
    items.push({
      _id: t._id,
      name: t.name,
      color: t.color,
      cadence: t.cadence,
      score: cur.score,
      needsData: cur.needsData || !scored,
      samples: cur.samples,
      previousScore: prev.needsData ? null : prev.score,
      trend: cur.needsData || prev.needsData ? 0 : cur.score - prev.score,
      streak: computeStreak(entries, t.cadence, now),
      lastEntry,
      fieldCount: t.fields.length,
    });
  }
  const composite = present.length ? Math.round(present.reduce((a, b) => a + b, 0) / present.length) : 0;
  return {
    trackers: items,
    asOf: dayStr(now),
    composite,
    credit: Math.round(300 + (composite / 100) * 550),
    hasScored: present.length > 0,
  };
}

export const getOverview = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;

    return trackerOverview(ctx, { ...args, timeZone: user.timezone });
  },
});

// One item per active tracker. Weekly entries are due once per calendar week.
export const getTodayChecklist = query({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];
    const trackers = (
      await ctx.db
        .query("trackers")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .collect()
    )
      .filter((t) => !t.archived)
      .sort((a, b) => a.order - b.order);
    const now = referenceDay(user.timezone);
    const items = [];
    for (const t of trackers) {
      const entries = await ctx.db
        .query("trackerEntries")
        .withIndex("by_tracker_date", (q) => q.eq("trackerId", t._id))
        .collect();
      const start = t.cadence === "weekly" ? goalPeriods(args.date).weekly : args.date;
      const entry = entries.findLast((e) => e.date >= start && e.date <= args.date && hasTrackerData(e.values));
      items.push({
        _id: t._id,
        name: t.name,
        color: t.color,
        done: hasTrackerData(entry?.values),
        score: entry?.scored === false ? null : (entry?.score ?? null),
        streak: computeStreak(entries, t.cadence, now),
      });
    }
    return items;
  },
});

// Prefill each step with this period's latest values.
export const getDueToday = query({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return [];
    const trackers = (
      await ctx.db
        .query("trackers")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .collect()
    )
      .filter((t) => !t.archived)
      .sort((a, b) => a.order - b.order);
    const items = [];
    for (const t of trackers) {
      const entry = await periodEntry(ctx, t, args.date, true);
      items.push({
        _id: t._id,
        name: t.name,
        color: t.color,
        cadence: t.cadence,
        fields: t.fields,
        date: entry?.date ?? args.date,
        trackerUpdatedAt: t.updatedAt,
        values: entry?.values ?? {},
        score: entry?.scored === false ? null : (entry?.score ?? null),
        done: hasTrackerData(entry?.values),
      });
    }
    return items;
  },
});

// Composite + per-tracker score time series for charts.
export const getSeries = query({
  args: { userId: v.id("users"), days: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { series: [], trackers: [] };
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return { series: [], trackers: [] };

    const days = Math.max(1, Math.min(Math.floor(args.days ?? 30), 180));
    const trackers = (
      await ctx.db
        .query("trackers")
        .withIndex("by_user", (q) => q.eq("userId", args.userId))
        .collect()
    )
      .filter((t) => !t.archived && t.fields.some((f) => (f.weight ?? 0) > 0))
      .sort((a, b) => a.order - b.order);

    const now = referenceDay(user.timezone);
    const entriesByTracker: Record<string, Doc<"trackerEntries">[]> = {};
    for (const t of trackers) {
      entriesByTracker[t._id] = await ctx.db
        .query("trackerEntries")
        .withIndex("by_tracker_date", (q) =>
          q
            .eq("trackerId", t._id)
            .gte("date", dayStr(now - (days + 55) * DAY))
            .lte("date", dayStr(now)),
        )
        .collect();
    }

    const series: Array<Record<string, string | number | null>> = [];
    for (let i = days - 1; i >= 0; i--) {
      const endMs = now - i * DAY;
      const row: Record<string, string | number | null> = {
        date: dayStr(endMs),
        label: new Date(endMs).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      };
      const present: number[] = [];
      for (const t of trackers) {
        const cur = currentScore(entriesByTracker[t._id], t.cadence, endMs);
        if (!cur.needsData) {
          row[t._id] = cur.score;
          present.push(cur.score);
        }
      }
      // An unmeasured date is a gap, not a score of zero.
      row.composite = present.length ? Math.round(present.reduce((a, b) => a + b, 0) / present.length) : null;
      series.push(row);
    }
    return { series, trackers: trackers.map((t) => ({ id: t._id, name: t.name, color: t.color })) };
  },
});

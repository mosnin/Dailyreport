import type { Doc } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import type { ReportCall } from "../lib/agent-tools";
import { saveDaily } from "./reports";
import { saveTrackerEntry, trackerOverview } from "./trackers";

function trackerValueValid(field: Doc<"trackers">["fields"][number], value: string | number | boolean) {
  if (field.type === "text") return typeof value === "string";
  if (field.type === "boolean") return typeof value === "boolean";
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  if (field.type === "scale")
    return Number.isInteger(value) && value >= (field.min ?? 1) && value <= (field.max ?? 10);
  return field.type !== "duration" || value >= 0;
}

// This module exports no client-callable functions. The userId is taken only
// from the live grant in the transaction that performs the operation.
export async function runReportTool(ctx: MutationCtx, user: Doc<"users">, call: ReportCall) {
  const userId = user._id;
  switch (call.name) {
    case "get_daily_report": {
      const { date } = call.args;
      const row = await ctx.db.query("dailyReports")
        .withIndex("by_user_date", q => q.eq("userId", userId).eq("date", date)).unique();
      return row ? { date, submittedAt: row.submittedAt, responses: row.responses } : null;
    }
    case "list_daily_reports": {
      const { from, to } = call.args;
      const rows = await ctx.db.query("dailyReports")
        .withIndex("by_user_date", q => q.eq("userId", userId).gte("date", from).lte("date", to)).take(31);
      return rows.map(({ date, responses, submittedAt }) => ({
        date, submittedAt, dayActivity: responses.dayActivity, tomorrowPlan: responses.tomorrowPlan,
      }));
    }
    case "save_daily_report": {
      const { date, expectedSubmittedAt, ...answers } = call.args;
      const existing = await ctx.db.query("dailyReports")
        .withIndex("by_user_date", q => q.eq("userId", userId).eq("date", date)).unique();
      if (existing && Object.entries(answers).every(([key, value]) => existing.responses[key] === value))
        return { date, submittedAt: existing.submittedAt, unchanged: true };
      if (existing?.submittedAt !== expectedSubmittedAt)
        return { error: "The report changed. Read it again and confirm your edits before saving." };
      const responses = { ...(existing?.responses ?? {}), ...answers };
      const { submittedAt } = await saveDaily(ctx, { userId, date, responses, expectedSubmittedAt: expectedSubmittedAt ?? null });
      return { date, submittedAt };
    }
    case "list_trackers": {
      const rows = await ctx.db.query("trackers").withIndex("by_user", q => q.eq("userId", userId)).collect();
      return rows.filter(t => !t.archived).sort((a, b) => a.order - b.order)
        .map(({ _id, name, fields, cadence, description }) => ({ trackerId: _id, name, fields, cadence, description }));
    }
    case "get_progress": {
      const result = await trackerOverview(ctx, { userId, timeZone: user.timezone });
      return {
        asOf: result.asOf,
        composite: result.hasScored ? result.composite : null,
        lifeScore: result.hasScored ? result.credit : null,
        trackers: result.trackers.map(({ _id, name, score, streak, trend, lastEntry, needsData, cadence }) => ({
          trackerId: _id, name, score: needsData ? null : score, streak, trend, lastEntry, cadence,
        })),
      };
    }
    case "create_tracker": {
      const { name, target, unit, cadence } = call.args;
      const rows = await ctx.db.query("trackers").withIndex("by_user", q => q.eq("userId", userId)).collect();
      const prior = rows.find(t => !t.archived && t.name.toLowerCase() === name.toLowerCase());
      if (prior) {
        const field = prior.fields[0];
        if (prior.cadence === cadence && prior.fields.length === 1 && field?.key === "value" &&
          field.target === target && field.unit === unit) return { trackerId: prior._id, unchanged: true };
        return { error: "A tracker already has this name. Check list_trackers." };
      }
      const now = Date.now();
      const trackerId = await ctx.db.insert("trackers", {
        userId, name, cadence, order: rows.length, createdAt: now, updatedAt: now, color: "sky",
        fields: [{ key: "value", type: "number", label: name, unit, target, weight: 1, direction: "higher" }],
      });
      return { trackerId, name, field: "value" };
    }
    case "get_tracker_entries":
    case "log_tracker": {
      const trackerId = ctx.db.normalizeId("trackers", call.args.trackerId);
      const tracker = trackerId && await ctx.db.get("trackers", trackerId);
      if (!trackerId || !tracker || tracker.userId !== userId || tracker.archived)
        return { error: "Tracker unavailable. Check list_trackers." };
      if (call.name === "get_tracker_entries") {
        const { from, to } = call.args;
        const rows = await ctx.db.query("trackerEntries").withIndex("by_tracker_date", q =>
          q.eq("trackerId", trackerId).gte("date", from).lte("date", to)).take(31);
        return rows.map(({ date, values, score, scored }) => ({ date, values, score: scored === false ? null : score }));
      }
      const { date, values } = call.args;
      const updates = Object.entries(values);
      if (!updates.length || updates.some(([key, value]) => {
        const field = tracker.fields.find(f => f.key === key);
        return !field || !trackerValueValid(field, value);
      })) return { error: "Use the field keys and value types from list_trackers." };
      const id = await saveTrackerEntry(ctx, tracker, { userId, trackerId, date, values, merge: true });
      const row = await ctx.db.get("trackerEntries", id);
      return { trackerId, date, score: row?.scored ? row.score : null };
    }
    case "get_study_log": {
      const { from, to } = call.args;
      const rows = await ctx.db.query("educationLogs").withIndex("by_user_date", q =>
        q.eq("userId", userId).gte("date", from).lte("date", to)).take(201);
      if (rows.length > 200) return { error: "More than 200 sessions. Select a shorter range." };
      return {
        totalMinutes: rows.reduce((total, row) => total + row.minutes, 0),
        sessions: rows.map(({ date, skill, minutes, whatLearned, notes, mastery }) =>
          ({ date, skill, minutes, whatLearned, notes, selfRating: mastery })),
      };
    }
    case "log_study_session": {
      const { date, minutes, skill, whatLearned, notes } = call.args;
      const rows = await ctx.db.query("educationLogs").withIndex("by_user_date", q =>
        q.eq("userId", userId).eq("date", date)).collect();
      const duplicate = rows.some(s => s.skill === skill && s.minutes === minutes &&
        s.whatLearned === whatLearned && s.notes === notes);
      if (!duplicate) await ctx.db.insert("educationLogs", { userId, ...call.args, createdAt: Date.now() });
      return { date, skill, minutes, unchanged: duplicate };
    }
  }
}

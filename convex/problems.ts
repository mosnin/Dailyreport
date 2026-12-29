import { isDay } from "../lib/progress";
import { requireOwner } from "./ownership";
import { mutation, query, internalQuery, internalMutation } from "./_generated/server";
import { v } from "convex/values";

// ── Public queries ─────────────────────────────────────────────────────────

export const getAllProblems = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);

    const reports = await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId))
      .order("asc")
      .collect();

    type ProblemEntry = {
      title: string;
      firstSeen: string;
      lastSeen: string;
      solutions: string[];
      occurrences: number;
    };

    const problemMap = new Map<string, ProblemEntry>();

    for (const report of reports) {
      const responses = report.responses as Record<string, unknown>;
      if (!isDay(report.date) || !Array.isArray(responses?.problemsToSolve)) continue;

      for (const p of responses.problemsToSolve as Array<{ title: string; solutions: string }>) {
        if (typeof p?.title !== "string" || !p.title.trim()) continue;
        const solution = typeof p.solutions === "string" ? p.solutions.trim() : "";
        const key = p.title.trim().toLowerCase();

        if (problemMap.has(key)) {
          const existing = problemMap.get(key)!;
          existing.lastSeen = report.date;
          existing.occurrences++;
          if (solution && !existing.solutions.includes(solution)) {
            existing.solutions.push(solution);
          }
        } else {
          problemMap.set(key, {
            title: p.title.trim(),
            firstSeen: report.date,
            lastSeen: report.date,
            solutions: solution ? [solution] : [],
            occurrences: 1,
          });
        }
      }
    }

    const statuses = await ctx.db
      .query("problemStatuses")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();

    const statusMap = new Map(statuses.map((s) => [s.problemTitle, s]));

    return Array.from(problemMap.values()).map((p) => {
      const status = statusMap.get(p.title.toLowerCase());
      return {
        ...p,
        solvedManually: status?.solvedManually ?? null,
        aiResolved: status?.aiResolved ?? null,
        aiEvidence: status?.aiEvidence ?? null,
        resolvedAt: status?.updatedAt ?? null,
      };
    });
  },
});

// ── Internal queries (called by ai.ts action) ─────────────────────────────

export const getReportsForAnalysis = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const reports = await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(60);

    return reports.map((r) => ({
      date: r.date,
      responses: r.responses,
    }));
  },
});

// ── Internal mutations (called by ai.ts action) ───────────────────────────

export const saveAnalysisResults = internalMutation({
  args: {
    userId: v.id("users"),
    results: v.array(
      v.object({
        problemTitle: v.string(),
        aiResolved: v.boolean(),
        aiEvidence: v.string(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    for (const result of args.results) {
      const key = result.problemTitle.trim().toLowerCase();
      const existing = await ctx.db
        .query("problemStatuses")
        .withIndex("by_user_title", (q) => q.eq("userId", args.userId).eq("problemTitle", key))
        .unique();

      if (existing) {
        await ctx.db.patch(existing._id, {
          aiResolved: result.aiResolved,
          aiEvidence: result.aiEvidence,
          updatedAt: Date.now(),
        });
      } else {
        await ctx.db.insert("problemStatuses", {
          userId: args.userId,
          problemTitle: key,
          aiResolved: result.aiResolved,
          aiEvidence: result.aiEvidence,
          updatedAt: Date.now(),
        });
      }
    }
  },
});

// ── Public mutations ───────────────────────────────────────────────────────

export const setProblemStatus = mutation({
  args: {
    userId: v.id("users"),
    problemTitle: v.string(),
    solvedManually: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);

    const key = args.problemTitle.trim().toLowerCase();
    const existing = await ctx.db
      .query("problemStatuses")
      .withIndex("by_user_title", (q) => q.eq("userId", args.userId).eq("problemTitle", key))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        solvedManually: args.solvedManually,
        updatedAt: Date.now(),
      });
    } else {
      await ctx.db.insert("problemStatuses", {
        userId: args.userId,
        problemTitle: key,
        solvedManually: args.solvedManually,
        updatedAt: Date.now(),
      });
    }
  },
});

export const solvedNotes = query({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    await requireOwner(ctx, userId);
    const reports = await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) => q.eq("userId", userId))
      .order("desc")
      .take(60);
    return reports.flatMap((r) => {
      const raw: unknown = r.responses?.problemsSolvedToday;
      const notes = Array.isArray(raw)
        ? raw.filter((t): t is string => typeof t === "string" && !!t.trim())
        : [];
      return isDay(r.date) && notes.length ? [{ date: r.date, notes }] : [];
    });
  },
});

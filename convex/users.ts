import { mutation, query, internalQuery, internalMutation, env } from "./_generated/server";
import { v } from "convex/values";
import { components } from "./_generated/api";
import { hasReflection, streak } from "../lib/progress";
import { authComponent, signInMethod } from "./auth";
import { currentProfile, requireOwner } from "./ownership";

export const loginMethod = query({ args: {}, handler: () => signInMethod() });

export const current = query({
  args: {},
  handler: currentProfile,
});

// Bind the stable Reports row only to a verified provider subject. Old profile
// emails were browser-supplied, so they are never proof of an account link.
export const ensure = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await authComponent.getAuthUser(ctx);
    if (!identity?.email || identity.emailVerified !== true) throw new Error("Verified email required");
    const existing = await currentProfile(ctx);
    if (existing) return existing;

    const email = identity.email.trim().toLowerCase();
    const authId = identity._id;
    // Pause first-time links and registrations while the verified export is being
    // staged. Existing Better Auth profiles continue to work during a retry.
    if (env.ACCOUNT_IMPORT_PENDING === "1") return null;
    const link = await ctx.db.query("accountLinks").withIndex("by_email", q => q.eq("email", email)).unique();
    if (link) {
      const user = await ctx.db.query("users")
        .withIndex("by_clerk_id", q => q.eq("clerkId", link.clerkId)).unique();
      if (user) {
        if (user.authId) throw new Error("Account already linked");
        await ctx.db.patch("users", user._id, { authId, email });
        await ctx.db.delete("accountLinks", link._id);
        return { ...user, authId, email };
      }
      // Some returning users only opened Learn. Retain their learning subject too.
      await ctx.db.delete("accountLinks", link._id);
    } else {
      // Never silently replace an unclaimed legacy profile with an empty one.
      const prior = await ctx.db.query("users").withIndex("by_email", q => q.eq("email", email)).first();
      if (prior) return null;
    }

    const id = await ctx.db.insert("users", {
      authId, email,
      ...(link ? { clerkId: link.clerkId } : {}),
      name: identity.name?.trim() || email.split("@")[0],
      onboardingComplete: false,
      createdAt: Date.now(),
    });
    return ctx.db.get("users", id);
  },
});

// Operator-only import of verified primary addresses from the old provider.
// Re-running the same import is safe. Conflicting bindings fail the whole batch.
export const stageLegacyAccounts = internalMutation({
  args: { accounts: v.optional(v.array(v.object({ clerkId: v.string(), email: v.string() }))) },
  handler: async (ctx, args) => {
    const batch = args.accounts ? [] : await ctx.db.query("accountImport").take(100);
    const accounts = args.accounts ?? batch;
    if (accounts.length > 100) throw new Error("Import at most 100 accounts at a time");
    let staged = 0;
    for (const account of accounts) {
      const clerkId = account.clerkId.trim();
      const email = account.email.trim().toLowerCase();
      if (!/^user_[a-zA-Z0-9]+$/.test(clerkId) || !/^[^@\s]+@[^@\s]+$/.test(email))
        throw new Error("Invalid account");
      const byEmail = await ctx.db.query("accountLinks").withIndex("by_email", q => q.eq("email", email)).unique();
      const byId = await ctx.db.query("accountLinks").withIndex("by_legacy", q => q.eq("clerkId", clerkId)).unique();
      if (byEmail || byId) {
        if (byEmail?._id !== byId?._id) throw new Error("Conflicting legacy accounts");
        continue;
      }
      const user = await ctx.db.query("users").withIndex("by_clerk_id", q => q.eq("clerkId", clerkId)).unique();
      const matches = await ctx.db.query("users").withIndex("by_email", q => q.eq("email", email)).take(2);
      if (matches.some(m => m._id !== user?._id)) throw new Error("Resolve duplicate profiles before linking");
      if (user?.authId) {
        if (user.email.trim().toLowerCase() !== email) throw new Error("Account already linked to another address");
        continue;
      }
      await ctx.db.insert("accountLinks", { email, clerkId });
      staged++;
    }
    for (const row of batch) await ctx.db.delete("accountImport", row._id);
    return args.accounts ? { staged } : { staged, processed: batch.length };
  },
});

// Only the operator can provision users, and only from the private table of
// verified export records. Creation and linking are one Convex transaction.
// Never issue sessions, transfer password hashes or import OAuth credentials.
export const provisionLegacyAccounts = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (env.ACCOUNT_IMPORT_PENDING !== "1") throw new Error("Set the account import hold before provisioning");
    const links = await ctx.db.query("accountLinks").take(25);
    for (const { _id, email, clerkId } of links) {
      const profile = await ctx.db.query("users")
        .withIndex("by_clerk_id", q => q.eq("clerkId", clerkId)).unique();
      const match = await ctx.db.query("users")
        .withIndex("by_email", q => q.eq("email", email)).unique();
      if ((profile && profile.email.trim().toLowerCase() !== email) ||
          (match && match._id !== profile?._id) || profile?.authId)
        throw new Error("Reconcile the legacy profile before provisioning");

      const existing = await ctx.runQuery(components.betterAuth.adapter.findOne, {
        model: "user", where: [{ field: "email", value: email }],
      });
      if (existing) throw new Error("Reconcile the existing identity before provisioning");
      const now = Date.now();
      const name = profile?.name?.trim() || email.split("@")[0];
      const identity = await ctx.runMutation(components.betterAuth.adapter.create, {
        input: { model: "user", data: {
          name, email, emailVerified: true, createdAt: now, updatedAt: now,
        } },
      });
      if (!identity?._id || identity.email !== email || !identity.emailVerified)
        throw new Error("Identity creation failed");
      const authId = identity._id;
      if (profile) {
        // Keep every legacy field and every relationship, including the Learn subject.
        await ctx.db.patch("users", profile._id, { authId });
      } else {
        await ctx.db.insert("users", {
          authId, clerkId, email, name, createdAt: now, onboardingComplete: false,
        });
      }
      await ctx.db.delete("accountLinks", _id);
    }
    return { provisioned: links.length };
  },
});

// Report counts only. No profile or credential data leaves the deployment.
export const migrationStatus = internalQuery({
  args: { cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { cursor }) => {
    const page = await ctx.db.query("users")
      .withIndex("by_clerk_id", q => q.gt("clerkId", undefined))
      .paginate({ cursor, numItems: 100 });
    let linked = 0, pending = 0, missing = 0;
    for (const profile of page.page) {
      if (profile.authId) {
        const account = await ctx.runQuery(components.betterAuth.adapter.findOne, {
          model: "user", where: [{ field: "_id", value: profile.authId }],
        });
        if (account?.emailVerified && account.email === profile.email.trim().toLowerCase()) linked++;
        else missing++;
      } else if (profile.clerkId && await ctx.db.query("accountLinks")
        .withIndex("by_legacy", q => q.eq("clerkId", profile.clerkId!)).unique()) pending++;
      else missing++;
    }
    return { linked, pending, missing, cursor: page.isDone ? null : page.continueCursor };
  },
});

export const completeOnboarding = mutation({
  args: {
    userId: v.id("users"),
    bio: v.string(),
    timezone: v.string(),
    dreams: v.object({
      financial: v.optional(v.string()),
      health: v.optional(v.string()),
      relationships: v.optional(v.string()),
      other: v.optional(v.string()),
    }),
    yearlyGoal: v.string(),
  },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);

    await ctx.db.patch(args.userId, {
      bio: args.bio,
      timezone: args.timezone,
      onboardingComplete: true,
    });

    const now = Date.now();
    const dreamCategories = ["financial", "health", "relationships", "other"] as const;
    for (const cat of dreamCategories) {
      const title = args.dreams[cat]?.trim();
      if (title) {
        await ctx.db.insert("dreams", {
          userId: args.userId,
          category: cat,
          title,
          createdAt: now,
        });
      }
    }

    if (args.yearlyGoal.trim()) {
      const year = new Date().getFullYear().toString();
      await ctx.db.insert("goals", {
        userId: args.userId,
        category: "yearly",
        periodKey: year,
        title: args.yearlyGoal.trim(),
        completed: false,
        createdAt: now,
      });
    }
  },
});

export const migrateLifelongGoals = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await requireOwner(ctx, args.userId);

    if (user.lifelongMigrated) return { migrated: 0 };

    const lifelong = await ctx.db
      .query("goals")
      .withIndex("by_user_category_period", (q) =>
        q.eq("userId", args.userId).eq("category", "lifelong").eq("periodKey", "all")
      )
      .collect();

    // Keep original identifiers, links, completion and dates available for
    // exports. Legacy entries are excluded from active goals and analytics.
    for (const g of lifelong) {
      await ctx.db.insert("dreams", {
        userId: args.userId,
        category: "other",
        title: g.title,
        createdAt: g.createdAt,
      });
    }

    await ctx.db.patch(args.userId, { lifelongMigrated: true });
    return { migrated: lifelong.length };
  },
});

export const updateStyles = mutation({
  args: {
    userId: v.id("users"),
    affirmationStyle: v.optional(v.string()),
    affirmationCustomInstructions: v.optional(v.string()),
    visualizationStyle: v.optional(v.string()),
    visualizationCustomInstructions: v.optional(v.string()),
    expected: v.optional(v.object({
      affirmationStyle:v.string(),
      affirmationCustomInstructions:v.string(),
      visualizationStyle:v.string(),
      visualizationCustomInstructions:v.string(),
    })),
  },
  handler: async (ctx, args) => {
    const current=await requireOwner(ctx, args.userId);
    const {userId,expected,...patch}=args;
    if (expected && (
      (current.affirmationStyle ?? "grateful") !== expected.affirmationStyle ||
      (current.visualizationStyle ?? "cinematic") !== expected.visualizationStyle ||
      (current.affirmationCustomInstructions ?? "") !== expected.affirmationCustomInstructions ||
      (current.visualizationCustomInstructions ?? "") !== expected.visualizationCustomInstructions
    )) throw Error("Style preferences changed elsewhere.");
    // A preset can be tried without throwing away the custom prompt.
    await ctx.db.patch(userId,patch);
  },
});

// ── Admin functions ────────────────────────────────────────────────────────

const planType = v.union(v.literal("free"), v.literal("pro"), v.literal("unlimited"));
const roleType = v.union(v.literal("user"), v.literal("admin"));

export const listAll = query({
  args: {},
  handler: async (ctx) => {
    const caller = await currentProfile(ctx);
    if (!caller || caller.role !== "admin") return null;
    const users = await ctx.db.query("users").order("desc").collect();
    // Account management never needs another person's journal preferences,
    // biography, payment identifiers, or authentication identifiers.
    return users.map(({ _id, name, email, plan = "free", role = "user" }) =>
      ({ _id, name, email, plan, role }));
  },
});

export const adminUpdatePlan = mutation({
  args: {
    targetUserId: v.id("users"), plan: planType, expected: v.optional(planType),
  },
  handler: async (ctx, { targetUserId, plan, expected }) => {
    const caller = await currentProfile(ctx);
    if (!caller || caller.role !== "admin") throw new Error("Unauthorized");
    const target = await ctx.db.get("users", targetUserId);
    if (!target || (expected && (target.plan ?? "free") !== expected))
      throw Error("The account plan changed.");
    await ctx.db.patch("users", targetUserId, { plan, planUpdatedAt: Date.now() });
  },
});

export const adminUpdateRole = mutation({
  args: {
    targetUserId: v.id("users"), role: roleType, expected: v.optional(roleType),
  },
  handler: async (ctx, { targetUserId, role, expected }) => {
    const caller = await currentProfile(ctx);
    if (!caller || caller.role !== "admin" || caller._id === targetUserId)
      throw new Error("Unauthorized");
    const target = await ctx.db.get("users", targetUserId);
    if (!target || (expected && (target.role ?? "user") !== expected))
      throw Error("The account role changed.");
    if (role === "admin" && !target.authId) throw Error("Verified account required");
    await ctx.db.patch("users", targetUserId, { role });
  },
});

export const updateProfile = mutation({
  args: {
    userId: v.id("users"), name: v.string(), bio: v.optional(v.string()),
    expected: v.optional(v.object({ name:v.string(), bio:v.string() })),
  },
  handler: async (ctx, args) => {
    const user = await requireOwner(ctx, args.userId);
    if (!args.name.trim()) throw Error("Enter your name.");
    if (args.expected && (args.expected.name !== (user.name ?? "") ||
        args.expected.bio !== (user.bio ?? ""))) throw Error("Your profile changed elsewhere.");
    await ctx.db.patch(args.userId, {
      name: args.name.trim(),
      bio: args.bio?.trim() ?? undefined,
    });
  },
});

export const updateAnalysis = mutation({
  args: { userId:v.id("users"), enabled:v.boolean() },
  handler: async (ctx, {userId, enabled}) => {
    await requireOwner(ctx,userId);
    await ctx.db.patch("users",userId,{automaticAI:enabled});
  },
});

export const updateEmailOptOut = mutation({
  args: { userId: v.id("users"), optOut: v.boolean() },
  handler: async (ctx, args) => {
    await requireOwner(ctx, args.userId);
    await ctx.db.patch(args.userId, { emailOptOut: args.optOut });
  },
});

export const updateTimezone = mutation({
  args: { userId: v.id("users"), timezone: v.string(), ifMissing: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const user = await requireOwner(ctx, args.userId);
    if (args.ifMissing && user.timezone) return;
    if (!args.timezone || args.timezone.length > 100) throw new Error("Invalid time zone");
    new Intl.DateTimeFormat("en-US", { timeZone: args.timezone });
    await ctx.db.patch(args.userId, { timezone: args.timezone });
  },
});

// Called by server-side actions (no auth context) - returns minimal user fields needed by the agent
export const getUserForScheduler = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user) return null;
    return { name: user.name, timezone: user.timezone ?? "UTC", externalId: user.clerkId ?? user.authId };
  },
});

export const getStats = query({
  args: { userId: v.id("users"), clientDate: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db.get(args.userId);
    if (!user || user.authId !== identity.subject) return null;

    const now = Date.now();
    const createdAt = user.createdAt;
    const dayMs = 86400000;

    const daysSinceSignup = Math.floor((now - createdAt) / dayMs);
    const weeksSinceSignup = Math.floor(daysSinceSignup / 7);

    const dailyReports = await ctx.db
      .query("dailyReports")
      .withIndex("by_user_date", (q) => q.eq("userId", args.userId))
      .collect();

    const weeklyReports = await ctx.db
      .query("weeklyReports")
      .withIndex("by_user_week", (q) => q.eq("userId", args.userId))
      .collect();

    const today = args.clientDate ?? new Date().toISOString().slice(0,10);
    const dates = [...new Set(dailyReports
      .filter(r => r.date <= today && hasReflection(r.responses)).map(r => r.date))];
    const dailyAccuracy = Math.round((dates.length / Math.max(1, daysSinceSignup + 1)) * 100);
    const weeklyAccuracy = Math.round((weeklyReports.length / Math.max(1, weeksSinceSignup + 1)) * 100);

    return {
      dailyAccuracy: Math.min(dailyAccuracy, 100),
      weeklyAccuracy: Math.min(weeklyAccuracy, 100),
      streak: streak(dates, today).current,
      totalDailyReports: dates.length,
      totalWeeklyReports: weeklyReports.length,
    };
  },
});

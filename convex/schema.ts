import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const access = v.union(v.literal("off"), v.literal("read"), v.literal("write"));
export const agentAccess = v.object({
  reports: access,
  trackers: access,
  study: access,
  curriculum: v.union(v.literal("off"), v.literal("read"), v.literal("assess"), v.literal("manage")),
});

export default defineSchema({
  agentKeys: defineTable({
    userId: v.id("users"),
    label: v.string(),
    digest: v.string(),
    access: agentAccess,
    expiresAt: v.number(),
    lastUsedAt: v.optional(v.number()),
    curriculum: v.optional(v.object({ id: v.string(), wrapped: v.string() })),
  }).index("by_user_expiry", ["userId", "expiresAt"]).index("by_digest", ["digest"]),

  // Temporary import buffer. The operator tool only sends verified ID/email pairs.
  accountImport: defineTable({ email: v.string(), clerkId: v.string() }),

  accountLinks: defineTable({
    email: v.string(),
    clerkId: v.string(),
  }).index("by_email", ["email"]).index("by_legacy", ["clerkId"]),

  users: defineTable({
    authId: v.optional(v.string()),
    clerkId: v.optional(v.string()), // Legacy external reference, never an authentication subject.
    email: v.string(),
    name: v.string(),
    timezone: v.optional(v.string()),
    bio: v.optional(v.string()),
    onboardingComplete: v.optional(v.boolean()),
    lifelongMigrated: v.optional(v.boolean()),
    affirmationStyle: v.optional(v.string()),
    affirmationCustomInstructions: v.optional(v.string()),
    visualizationStyle: v.optional(v.string()),
    visualizationCustomInstructions: v.optional(v.string()),
    role: v.optional(v.union(v.literal("user"), v.literal("admin"))),
    plan: v.optional(v.union(v.literal("free"), v.literal("pro"), v.literal("unlimited"))),
    creemCustomerId: v.optional(v.string()),
    creemSubscriptionId: v.optional(v.string()),
    planUpdatedAt: v.optional(v.number()),
    emailOptOut: v.optional(v.boolean()),
    // Only an explicit account preference permits background analysis.
    automaticAI: v.optional(v.boolean()),
    createdAt: v.number(),
  })
    .index("by_auth_id", ["authId"])
    .index("by_email", ["email"])
    .index("by_clerk_id", ["clerkId"])
    .index("by_creem_subscription", ["creemSubscriptionId"]),

  dailyReports: defineTable({
    userId: v.id("users"),
    date: v.string(),
    responses: v.any(),
    embedding: v.optional(v.array(v.float64())),
    submittedAt: v.number(),
  })
    .index("by_user_date", ["userId", "date"])
    .vectorIndex("by_embedding", {
      vectorField: "embedding",
      dimensions: 1536,
      filterFields: ["userId"],
    }),

  weeklyReports: defineTable({
    userId: v.id("users"),
    weekStartDate: v.string(),
    responses: v.any(),
    embedding: v.optional(v.array(v.float64())),
    submittedAt: v.number(),
  })
    .index("by_user_week", ["userId", "weekStartDate"])
    .vectorIndex("by_embedding", {
      vectorField: "embedding",
      dimensions: 1536,
      filterFields: ["userId"],
    }),

  pushSubscriptions: defineTable({
    userId: v.id("users"),
    endpoint: v.string(),
    p256dh: v.string(),
    auth: v.string(),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  sentNotifications: defineTable({
    userId: v.id("users"),
    type: v.union(
      v.literal("daily"),
      v.literal("weekly"),
      v.literal("email_digest"),
      v.literal("email_reminder"),
      v.literal("morning_briefing")
    ),
    date: v.string(),
  }).index("by_user_type_date", ["userId", "type", "date"]),

  aiInsights: defineTable({
    userId: v.id("users"),
    weekStartDate: v.string(),
    content: v.string(),
    scores: v.optional(
      v.object({
        momentum: v.number(),   // -100 to 100
        execution: v.number(),  // 0 to 100
        wellbeing: v.number(),  // 0 to 100
        growth: v.number(),     // 0 to 100
      })
    ),
    generatedAt: v.number(),
  }).index("by_user_week", ["userId", "weekStartDate"]),

  affirmations: defineTable({
    userId: v.id("users"),
    text: v.string(),
    source: v.union(v.literal("manual"), v.literal("ai"), v.literal("saved")),
    pinned:v.optional(v.boolean()),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  problemStatuses: defineTable({
    userId: v.id("users"),
    problemTitle: v.string(),
    solvedManually: v.optional(v.boolean()),
    aiResolved: v.optional(v.boolean()),
    aiEvidence: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_title", ["userId", "problemTitle"]),

  affirmationSessions: defineTable({
    userId: v.id("users"),
    date: v.string(),
    rounds: v.number(),
  }).index("by_user_date", ["userId", "date"]),

  visualizations: defineTable({
    userId: v.id("users"),
    date: v.string(),
    scenarios: v.array(
      v.object({ title: v.string(), description: v.string() })
    ),
    completedIndexes: v.array(v.number()),
    rehearsals: v.optional(v.array(v.object({ dreamId: v.id("dreams"), title: v.string() }))),
    generatedAt: v.number(),
  }).index("by_user_date", ["userId", "date"]),

  goals: defineTable({
    userId: v.id("users"),
    category: v.union(
      v.literal("lifelong"), // kept for backwards compat with existing data; UI no longer creates these
      v.literal("yearly"),
      v.literal("quarterly"),
      v.literal("monthly"),
      v.literal("weekly")
    ),
    // "all" | "2026" | "2026-Q2" | "2026-04" | "2026-04-28"
    periodKey: v.string(),
    title: v.string(),
    completed: v.boolean(),
    createdAt: v.number(),
  }).index("by_user_category_period", ["userId", "category", "periodKey"]),

  dreams: defineTable({
    userId: v.id("users"),
    category: v.union(
      v.literal("financial"),
      v.literal("health"),
      v.literal("relationships"),
      v.literal("other")
    ),
    title: v.string(),
    createdAt: v.number(),
  }).index("by_user_category", ["userId", "category"]),

  rateLimitUsage: defineTable({
    userId: v.id("users"),
    action: v.string(),
    date: v.string(),
    count: v.number(),
  }).index("by_user_action_date", ["userId", "action", "date"]),

  givingEntries: defineTable({
    userId: v.id("users"),
    date: v.string(),
    text: v.string(),
    createdAt: v.number(),
  }).index("by_user_date", ["userId", "date"]),

  inspirations: defineTable({
    userId: v.id("users"),
    date: v.string(),
    stories: v.array(
      v.object({ title: v.string(), principle: v.string(), story: v.string() })
    ),
    generatedAt: v.number(),
  }).index("by_user_date", ["userId", "date"]),

  dailyBriefs: defineTable({
    userId: v.id("users"),
    date: v.string(),
    content: v.string(),
  }).index("by_user_date", ["userId", "date"]),

  energyAnalysis: defineTable({
    userId: v.id("users"),
    analyzedAt: v.number(),
    dayScores: v.array(v.object({ date: v.string(), score: v.number(), keywords: v.array(v.string()) })),
    drainFactors: v.array(v.object({ factor: v.string(), count: v.number() })),
    rechargeFactors: v.array(v.object({ factor: v.string(), count: v.number() })),
  }).index("by_user", ["userId"]),

  weekDrafts: defineTable({
    userId: v.id("users"),
    weekStartDate: v.string(), // Monday yyyy-MM-dd
    bullets: v.array(v.string()), // 3-5 short bullet strings
    generatedAt: v.number(),
  }).index("by_user_week", ["userId", "weekStartDate"]),

  rituals: defineTable({
    userId: v.id("users"),
    title: v.string(),
    order: v.number(),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  ritualLogs: defineTable({
    userId: v.id("users"),
    date: v.string(),
    completedIds: v.array(v.string()),
    // Preserve the checklist as the user saw it on this date. Older records
    // still have their original completion IDs and need no migration.
    items:v.optional(v.array(v.object({id:v.string(),title:v.string()}))),
  }).index("by_user_date", ["userId", "date"]),

  integrations: defineTable({
    userId: v.id("users"),
    platform: v.union(
      v.literal("slack"),
      v.literal("notion"),
      v.literal("clickup"),
      v.literal("trello"),
      v.literal("asana"),
      v.literal("googlecalendar"),
      v.literal("gmail")
    ),
    composioConnectionId: v.string(),
    pending: v.optional(v.object({
      nonce: v.string(),
      connectionId: v.string(),
      expiresAt: v.number(),
      from: v.union(v.literal("projects"),v.literal("settings")),
    })),
    connected: v.boolean(),
    connectedAt: v.number(),
    metadata: v.optional(v.any()),
  })
    .index("by_user", ["userId"])
    .index("by_user_platform", ["userId", "platform"]),

  agentJobs: defineTable({
    userId: v.id("users"),
    status: v.union(
      v.literal("queued"),
      v.literal("running"),
      v.literal("done"),
      v.literal("failed")
    ),
    intent: v.string(),
    progressLog: v.array(v.object({ ts: v.number(), text: v.string() })),
    result: v.optional(v.any()),
    error: v.optional(v.string()),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_user_status", ["userId", "status"]),

  externalTasks: defineTable({
    userId: v.id("users"),
    platform: v.union(
      v.literal("slack"),
      v.literal("notion"),
      v.literal("clickup"),
      v.literal("trello"),
      v.literal("asana")
    ),
    externalId: v.string(),
    title: v.string(),
    status: v.string(),
    dueDate: v.optional(v.string()),
    url: v.optional(v.string()),
    priority: v.optional(v.string()),
    completed: v.boolean(),
    lastSynced: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_platform", ["userId", "platform"])
    .index("by_user_external", ["userId", "externalId"]),

  // ── Life analytics: domain logs ──────────────────────────────────────────

  // Daily health + wellness report (physical + emotional self-care)
  healthLogs: defineTable({
    userId: v.id("users"),
    date: v.string(),
    sleepHours: v.optional(v.number()),
    energy: v.optional(v.number()),       // 1-10
    mood: v.optional(v.number()),         // 1-10
    stress: v.optional(v.number()),       // 1-10 (higher = more stressed)
    exerciseMinutes: v.optional(v.number()),
    exerciseType: v.optional(v.string()),
    nutrition: v.optional(v.number()),    // 1-10 quality
    water: v.optional(v.number()),        // glasses
    weight: v.optional(v.number()),
    gratitude: v.optional(v.string()),
    win: v.optional(v.string()),          // today's win
    notes: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_user_date", ["userId", "date"]),

  // Finance snapshots
  financeLogs: defineTable({
    userId: v.id("users"),
    date: v.string(),
    income: v.optional(v.number()),
    spending: v.optional(v.number()),
    saved: v.optional(v.number()),
    netWorth: v.optional(v.number()),
    financialStress: v.optional(v.number()), // 1-10 (higher = more stressed)
    category: v.optional(v.string()),
    notes: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_user_date", ["userId", "date"]),

  // Education / skill-learning sessions
  educationLogs: defineTable({
    // One id for a draft, including retries after the response is lost.
    saveId: v.optional(v.string()),
    // Stable node identity, independent of field renames in Applied IQ.
    topicId: v.optional(v.string()),
    editedAt: v.optional(v.number()),
    userId: v.id("users"),
    date: v.string(),
    skill: v.string(),
    minutes: v.number(),
    whatLearned: v.optional(v.string()),
    mastery: v.optional(v.number()),       // 0-100 self-rated
    linkedGoalId: v.optional(v.id("goals")),
    linkedGrowthId: v.optional(v.id("growthItems")),
    notes: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_date", ["userId", "date"])
    .index("by_user_topic", ["userId", "topicId"])
    .index("by_user_save", ["userId", "saveId"]),

  // Skills to learn + fears to overcome
  growthItems: defineTable({
    userId: v.id("users"),
    type: v.union(v.literal("skill"), v.literal("fear")),
    title: v.string(),
    description: v.optional(v.string()),
    status: v.union(v.literal("active"), v.literal("achieved"), v.literal("paused")),
    progress: v.number(),                  // 0-100
    targetDate: v.optional(v.string()),
    linkedGoalId: v.optional(v.id("goals")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_type", ["userId", "type"]),

  // Projects (manual or synced from ClickUp/Trello) tied to goals
  projects: defineTable({
    userId: v.id("users"),
    title: v.string(),
    description: v.optional(v.string()),
    source: v.union(v.literal("manual"), v.literal("clickup"), v.literal("trello")),
    externalId: v.optional(v.string()),
    externalUrl: v.optional(v.string()),
    status: v.string(),                    // planning | active | blocked | done
    progress: v.number(),                  // 0-100
    linkedGoalId: v.optional(v.id("goals")),
    color: v.optional(v.string()),
    dueDate: v.optional(v.string()),
    archived: v.optional(v.boolean()),
    lastSynced: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_external", ["userId", "externalId"])
    .index("by_user_status", ["userId", "status"]),

  // Project progress updates (the "project progress report")
  projectUpdates: defineTable({
    userId: v.id("users"),
    projectId: v.id("projects"),
    date: v.string(),
    progress: v.number(),                  // 0-100 snapshot
    hoursSpent: v.optional(v.number()),
    note: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_user_date", ["userId", "date"])
    .index("by_project", ["projectId"]),

  // Cached daily snapshots of computed life-area scores (for fast charts)
  lifeScores: defineTable({
    userId: v.id("users"),
    date: v.string(),
    health: v.number(),
    goals: v.number(),
    finance: v.number(),
    emotional: v.number(),
    progress: v.number(),
    execution: v.number(),
    composite: v.number(),
    computedAt: v.number(),
  }).index("by_user_date", ["userId", "date"]),

  // ── Dynamic, user-defined trackers (AI-designed) ─────────────────────────
  // A tracker is a custom thing the user measures (fitness, sobriety, a
  // business metric, learning a language...). Its fields + scoring drive
  // dynamically-rendered log forms, score rings and charts.
  trackers: defineTable({
    userId: v.id("users"),
    name: v.string(),
    emoji: v.optional(v.string()),
    color: v.string(),                       // palette key (see lib/trackers.ts)
    description: v.optional(v.string()),
    cadence: v.union(v.literal("daily"), v.literal("weekly")),
    fields: v.array(
      v.object({
        key: v.string(),
        label: v.string(),
        type: v.union(
          v.literal("number"),
          v.literal("scale"),
          v.literal("boolean"),
          v.literal("duration"),
          v.literal("text")
        ),
        unit: v.optional(v.string()),
        min: v.optional(v.number()),
        max: v.optional(v.number()),
        target: v.optional(v.number()),
        direction: v.optional(
          v.union(v.literal("higher"), v.literal("lower"), v.literal("target"), v.literal("boolean"))
        ),
        weight: v.number(),                  // 0 = logged but not scored
      })
    ),
    archived: v.optional(v.boolean()),
    order: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  trackerEntries: defineTable({
    userId: v.id("users"),
    trackerId: v.id("trackers"),
    date: v.string(),
    values: v.any(),                         // { [fieldKey]: number|boolean|string }
    score: v.number(),                       // computed 0-100 for this entry
    scored: v.optional(v.boolean()),          // false for new notes-only entries, preserve historical scores
    createdAt: v.number(),
  })
    .index("by_tracker_date", ["trackerId", "date"])
    .index("by_user_date", ["userId", "date"]),

  // Proactive AI coach insight, one cached card per user per day. Reads across
  // every tracker and surfaces the single most useful nudge on the home screen.
  trackerInsights: defineTable({
    userId: v.id("users"),
    date: v.string(),
    headline: v.string(),
    body: v.string(),
    tone: v.optional(v.string()),            // "win" | "warn" | "nudge"
    focusTrackerId: v.optional(v.id("trackers")),
    generatedAt: v.number(),
  }).index("by_user_date", ["userId", "date"]),

  // Cross-context AI recommendations for the Analytics page. Reads every tracker
  // AND recent daily reports together to suggest concrete ways to improve.
  trackerRecommendations: defineTable({
    userId: v.id("users"),
    date: v.string(),
    summary: v.optional(v.string()),
    items: v.array(
      v.object({
        title: v.string(),
        detail: v.string(),
        focus: v.optional(v.string()),       // tracker name or area this is about
      })
    ),
    generatedAt: v.number(),
  }).index("by_user_date", ["userId", "date"]),

});

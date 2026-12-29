"use node";

import { requireActionOwner } from "./ownership";
import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import OpenAI from "openai";
import { problemSuggestions, readAnswer, type Answer } from "../lib/insight-answer";

function getOpenAI() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

function affirmationStylePrompt(style: string, customInstructions: string | null): string {
  switch (style) {
    case "power":
      return `Each affirmation must be short, commanding, and declarative (2-3 short punchy sentences max).
Present tense only. No soft language - bold, direct, owned.
Example: "I run a seven-figure business. Every move I make compounds my power. I am built for this."`;
    case "spiritual":
      return `Each affirmation should feel deeply spiritual and energetically resonant.
Use language around universal alignment, divine flow, energy, and infinite abundance.
Example: "The universe has already delivered this into my reality. I am a vessel of infinite abundance, in perfect alignment with all I desire."`;
    case "poetic":
      return `Each affirmation should be beautifully written with original metaphor and lyrical language.
Avoid clichés. Use evocative imagery rooted in the user's specific dream or goal.
Example: "Like a river that carves through stone with patient certainty, I have carved my path - and wealth flows to me as naturally as water finds the sea."`;
    case "identity":
      return `Each affirmation should focus on the identity of the person - WHO they are, not just what they have.
Begin with or include phrases like "I am the kind of person who..." or ground in a core identity statement.
Example: "I am the kind of person who builds extraordinary things. Creating wealth isn't something I chase - it's simply who I am at my core."`;
    case "custom":
      return customInstructions?.trim()
        ? customInstructions.trim()
        : `Write powerful, personal affirmations in present tense rooted in the user's dreams and goals.`;
    default: // "grateful"
      return `Each affirmation MUST follow this exact pattern:
"I am so happy and grateful that I am [restate the dream/goal as a present reality]"
Write as though the dream is already fully realized. Keep each to one joyful, specific sentence.`;
  }
}

function visualizationStylePrompt(style: string, customInstructions: string | null): string {
  switch (style) {
    case "meditative":
      return `Generate calm, meditative visualization scenarios. Slow pace, breath-anchored, gentle body awareness.
No high drama or peak performance - pure peaceful knowing that the dream has arrived.
Use soft, present-moment sensory detail: warmth in the chest, settled breathing, quiet joy, spaciousness.
Write in second person present tense, 3-4 sentences.`;
    case "athletic":
      return `Generate high-energy, peak-performance visualization scenarios. Adrenaline, physical power, sharp mental focus, the electricity of being completely dialed in.
The user is operating at their absolute best - a warrior, a champion at the moment of victory.
Use intense, kinetic language. Heart rate, breath, muscle memory, the surge of winning.
Write in second person present tense, 3-4 sentences.`;
    case "spiritual":
      return `Generate spiritually-oriented visualization scenarios. Light expanding from the heart center, energy fields, divine alignment, the higher self witnessing the fulfilled dream.
Use language of universal love, quantum possibility, divine timing, and energetic truth.
The scene should feel transcendent and deeply connected to something larger than the individual.
Write in second person present tense, 3-4 sentences.`;
    case "narrative":
      return `Generate first-person narrative scenarios with a brief story arc: first a flash of remembering the struggle, then arriving fully in the moment of resolution.
The story has a beginning (a nod to who you were), a turning point, and an ending (the present reality of achievement).
Make it emotionally resonant - the contrast between the past doubt and present truth.
Write in second person present tense, 3-4 sentences.`;
    case "custom":
      return customInstructions?.trim()
        ? customInstructions.trim()
        : `Generate vivid, sensory-immersive visualization scenarios in second person present tense, 3-4 sentences each.`;
    default: // "cinematic"
      return `Generate intensely sensory, cinematic visualization scenarios.
Each must place the user inside a SPECIFIC, CONCRETE moment where the dream is already achieved.
Use rich sensory detail: what they see, hear, feel in their body, the emotional weight of the moment.
Write in second person present tense ("You are...", "You feel the weight of..."), 3-4 sentences.`;
  }
}

async function getEmbedding(text: string): Promise<number[]> {
  const openai = getOpenAI();
  const res = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return res.data[0].embedding;
}

function reportToText(responses: unknown): string {
  if (!responses || typeof responses !== "object") return String(responses ?? "");
  return Object.entries(responses as Record<string, unknown>)
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
}

export const embedDailyReport = internalAction({
  args: { reportId: v.id("dailyReports") },
  handler: async (ctx, args) => {
    if (!process.env.OPENAI_API_KEY) return;
    try {
      const report = await ctx.runQuery(internal.aiInternal.getDailyReportInternal, {
        reportId: args.reportId,
      });
      if (!report || !await ctx.runQuery(internal.aiInternal.backgroundEnabled, {userId:report.userId})) return;
      const embedding = await getEmbedding(reportToText(report.responses));
      await ctx.runMutation(internal.aiInternal.patchDailyEmbedding, {
        reportId: args.reportId,
        embedding,
      });
    } catch (err) {
      // Embedding failure must not fail the report submission; it can be retried manually
      console.error("embedDailyReport failed for", args.reportId, err);
    }
  },
});

export const embedWeeklyReport = internalAction({
  args: { reportId: v.id("weeklyReports") },
  handler: async (ctx, args) => {
    if (!process.env.OPENAI_API_KEY) return;
    try {
      const report = await ctx.runQuery(internal.aiInternal.getWeeklyReportInternal, {
        reportId: args.reportId,
      });
      if (!report || !await ctx.runQuery(internal.aiInternal.backgroundEnabled, {userId:report.userId})) return;
      const embedding = await getEmbedding(reportToText(report.responses));
      await ctx.runMutation(internal.aiInternal.patchWeeklyEmbedding, {
        reportId: args.reportId,
        embedding,
      });
    } catch (err) {
      console.error("embedWeeklyReport failed for", args.reportId, err);
    }
  },
});

function getMondayForDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00Z");
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().split("T")[0];
}

export const generateWeeklyInsight = internalAction({
  args: { userId: v.id("users"), weekStartDate: v.string(), requested: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    if (!process.env.OPENAI_API_KEY) return;
    if (!args.requested && !await ctx.runQuery(internal.aiInternal.backgroundEnabled, {userId:args.userId})) return;
    const [reports, priorHistory] = await Promise.all([
      ctx.runQuery(internal.aiInternal.getWeekReportsForInsight, {
        userId: args.userId,
        weekStartDate: args.weekStartDate,
      }),
      ctx.runQuery(internal.aiInternal.getProgressHistoryInternal, {
        userId: args.userId,
      }),
    ]);
    if (!reports || (reports.daily.length === 0 && !reports.weekly)) return;

    const openai = getOpenAI();
    const context = [
      reports.weekly
        ? `Weekly report:\n${reportToText(reports.weekly.responses)}`
        : "",
      reports.daily
        .map((r: { responses: unknown }, i: number) => `Day ${i + 1}:\n${reportToText(r.responses)}`)
        .join("\n\n"),
    ]
      .filter(Boolean)
      .join("\n\n");

    type PriorInsight = { weekStartDate: string; scores?: { momentum: number; execution: number; wellbeing: number; growth: number } };
    const priorScoresText = (priorHistory as PriorInsight[])
      .filter((r) => r.scores)
      .map((r) => `Week of ${r.weekStartDate}: momentum=${r.scores!.momentum}, execution=${r.scores!.execution}, wellbeing=${r.scores!.wellbeing}, growth=${r.scores!.growth}`)
      .join("\n");

    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are an accountability coach. Analyze the user's weekly reports and return JSON in this exact shape:
{
  "insight": "<2-3 sentence insight highlighting patterns, progress, and encouragement>",
  "scores": {
    "momentum": <integer -100 to 100>,
    "execution": <integer 0 to 100>,
    "wellbeing": <integer 0 to 100>,
    "growth": <integer 0 to 100>
  }
}

Scoring rubric:
- momentum (-100 to 100): direction of travel vs prior weeks. Negative = declining, 0 = steady, positive = improving. Use prior week scores below for calibration.
- execution (0-100): % of stated goals that were actually completed this week
- wellbeing (0-100): emotional health and energy level shown in reports
- growth (0-100): problem-solving effectiveness and learning demonstrated
${priorScoresText ? `\nPrior weeks for momentum calibration:\n${priorScoresText}` : ""}`,
          },
          { role: "user", content: context },
        ],
        max_tokens: 350,
      });

      const raw = completion.choices[0].message.content ?? "{}";
      let insight = "";
      let scores: { momentum: number; execution: number; wellbeing: number; growth: number } | undefined;
      try {
        const parsed = JSON.parse(raw);
        insight = parsed.insight ?? "";
        scores = parsed.scores ?? undefined;
      } catch {
        insight = raw;
      }

      await ctx.runMutation(internal.aiInternal.saveInsight, {
        userId: args.userId,
        weekStartDate: args.weekStartDate,
        content: insight,
        scores,
      });
    } catch (err) {
      console.error("generateWeeklyInsight failed for", args.userId, err);
    }
  },
});

export const analyzeProgress = action({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await requireActionOwner(ctx, args.userId);

    const [reports, existingInsights] = await Promise.all([
      ctx.runQuery(internal.aiInternal.getRecentReportsForInsights, { userId: args.userId }),
      ctx.runQuery(internal.aiInternal.getProgressHistoryInternal, { userId: args.userId }),
    ]);

    if (reports.daily.length === 0 && reports.weekly.length === 0) return "empty";

    // Group daily reports by Monday-week
    const byWeek: Record<string, { daily: { date: string; responses: unknown }[]; weekly: { responses: unknown }[] }> = {};
    for (const r of reports.daily as { date: string; responses: unknown }[]) {
      const mon = getMondayForDate(r.date);
      if (!byWeek[mon]) byWeek[mon] = { daily: [], weekly: [] };
      byWeek[mon].daily.push(r);
    }
    for (const r of reports.weekly as { weekStartDate: string; responses: unknown }[]) {
      const wk = r.weekStartDate;
      if (!byWeek[wk]) byWeek[wk] = { daily: [], weekly: [] };
      byWeek[wk].weekly.push(r);
    }

    // Only score weeks without scores yet
    type ExistingInsight = { weekStartDate: string; scores?: unknown };
    const alreadyScored = new Set(
      (existingInsights as ExistingInsight[]).filter((i) => i.scores).map((i) => i.weekStartDate)
    );
    // Always re-score the current (in-progress) week so it tracks daily report
    // submissions through the week. Past weeks are scored once and frozen.
    const currentMonday = getMondayForDate(new Date().toISOString().split("T")[0]);
    const weeksToScore = Object.keys(byWeek)
      .filter((w) => w === currentMonday || !alreadyScored.has(w))
      .sort();
    if (weeksToScore.length === 0) return "current";

    const weekContexts = weeksToScore.map((week) => {
      const data = byWeek[week];
      const dailyText = data.daily
        .map((r, i) => `Day ${i + 1}: ${reportToText(r.responses)}`)
        .join("\n");
      const weeklyText = data.weekly[0] ? `Weekly review: ${reportToText(data.weekly[0].responses)}` : "";
      return { week, context: [dailyText, weeklyText].filter(Boolean).join("\n") };
    });

    // Prior scored weeks for momentum calibration
    const priorScoresText = (existingInsights as ExistingInsight[])
      .filter((r) => r.scores)
      .map((r) => {
        const s = r.scores as { momentum: number; execution: number; wellbeing: number; growth: number };
        return `Week of ${r.weekStartDate}: momentum=${s.momentum}, execution=${s.execution}, wellbeing=${s.wellbeing}, growth=${s.growth}`;
      })
      .join("\n");

    const openai = getOpenAI();
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are an accountability coach scoring weekly report data.
For each week provided, score these 4 dimensions:
- momentum (-100 to 100): direction of travel. Score chronologically - early weeks set the baseline, later weeks are judged relative to each other and to prior history.
- execution (0-100): % of stated goals actually completed
- wellbeing (0-100): emotional health and energy level
- growth (0-100): problem-solving effectiveness and learning rate

${priorScoresText ? `Prior scored weeks for momentum calibration:\n${priorScoresText}\n` : ""}
Return JSON: { "weeks": [ { "weekStartDate": "YYYY-MM-DD", "scores": { "momentum": N, "execution": N, "wellbeing": N, "growth": N } } ] }`,
          },
          {
            role: "user",
            content: weekContexts
              .map((w) => `=== Week of ${w.week} ===\n${w.context}`)
              .join("\n\n---\n\n"),
          },
        ],
        max_tokens: 800,
      });

      const raw = completion.choices[0].message.content ?? '{"weeks":[]}';
      let scoredWeeks: Array<{ weekStartDate: string; scores: { momentum: number; execution: number; wellbeing: number; growth: number } }> = [];
      try {
        const parsed = JSON.parse(raw);
        scoredWeeks = parsed.weeks ?? [];
      } catch {
        return;
      }

      let saved = 0;
      for (const { weekStartDate, scores } of scoredWeeks) {
        if (!weeksToScore.includes(weekStartDate) || !scores ||
          ![scores.execution,scores.momentum,scores.wellbeing,scores.growth].every(n=>Number.isFinite(n)&&n>=0&&n<=100)) continue;
        await ctx.runMutation(internal.aiInternal.saveProgressScores, {
          userId: args.userId,
          weekStartDate,
          scores,
        });
        saved++;
      }
      return saved ? "updated" : "failed";
    } catch {
      return "failed";
    }
  },
});

export const semanticSearch = action({
  args: {
    userId: v.id("users"),
    query: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<Array<{
    type:"daily"|"weekly"; date:string; responses:Record<string,unknown>; score:number;
  }>> => {
    await requireActionOwner(ctx, args.userId);
    if (!args.query.trim() || args.query.length > 500) throw Error("Enter a question of 500 characters or fewer.");
    await ctx.runMutation(internal.rateLimits.checkAndConsume, { userId: args.userId, action: "semanticSearch" });
    const limit = Math.max(1, Math.min(20, Math.trunc(args.limit ?? 8)));
    let embedding: number[];
    try {
      embedding = await getEmbedding(args.query);
    } catch (err) {
      console.error("semanticSearch embedding failed:", err);
      throw new Error("Search by meaning is unavailable. Try a keyword search.");
    }

    const [dailyResults, weeklyResults] = await Promise.all([
      ctx.vectorSearch("dailyReports", "by_embedding", {
        vector: embedding,
        limit,
        filter: (q) => q.eq("userId", args.userId),
      }),
      ctx.vectorSearch("weeklyReports", "by_embedding", {
        vector: embedding,
        limit,
        filter: (q) => q.eq("userId", args.userId),
      }),
    ]);

    const daily = await Promise.all(dailyResults.map(async (r) => {
      const doc = await ctx.runQuery(internal.aiInternal.getDailyReportInternal, { reportId: r._id });
      return doc?.userId === args.userId ?
        { date:doc.date, responses:doc.responses, type:"daily" as const, score:r._score } : null;
    }));
    const weekly = await Promise.all(weeklyResults.map(async (r) => {
      const doc = await ctx.runQuery(internal.aiInternal.getWeeklyReportInternal, { reportId: r._id });
      return doc?.userId === args.userId ?
        { date:doc.weekStartDate, responses:doc.responses, type:"weekly" as const, score:r._score } : null;
    }));
    return [...daily, ...weekly].filter(item => item !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  },
});

export const generateAffirmations = action({
  args: {
    userId: v.id("users"),
    count: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<string[]> => {
    await requireActionOwner(ctx, args.userId);
    await ctx.runMutation(internal.rateLimits.checkAndConsume, { userId: args.userId, action: "affirmations" });
    const [dreams, goals, reports, styles] = await Promise.all([
      ctx.runQuery(internal.aiInternal.getAllDreams, { userId: args.userId }),
      ctx.runQuery(internal.aiInternal.getGoalsForVisualization, { userId: args.userId }),
      ctx.runQuery(internal.aiInternal.getRecentReportsForInsights, { userId: args.userId }),
      ctx.runQuery(internal.aiInternal.getUserStyles, { userId: args.userId }),
    ]);

    const dreamLines: string[] = [];
    const categoryLabels: Record<string, string> = {
      financial: "Financial",
      health: "Health",
      relationships: "Relationships",
      other: "Other",
    };
    for (const [cat, titles] of Object.entries(dreams as Record<string, string[]>)) {
      for (const t of titles) {
        dreamLines.push(`[${categoryLabels[cat]}] ${t}`);
      }
    }

    const goalLines: string[] = [
      ...(goals.yearly as string[]).map((t: string) => `[This year] ${t}`),
      ...(goals.monthly as string[]).map((t: string) => `[This month] ${t}`),
      ...(goals.weekly as string[]).map((t: string) => `[This week] ${t}`),
    ];

    const recentDaily = (reports.daily as { date: string; responses: unknown }[])
      .slice(0, 5)
      .map((r) => reportToText(r.responses))
      .join("\n\n");

    const count = args.count ?? 5;
    const dreamsContext = dreamLines.length
      ? `User's life dreams:\n${dreamLines.join("\n")}`
      : "";
    const goalsContext = goalLines.length
      ? `User's current active goals (incomplete only):\n${goalLines.join("\n")}`
      : "";
    const reportsContext = recentDaily ? `Recent daily context:\n${recentDaily}` : "";
    const userContent = [dreamsContext, goalsContext, reportsContext].filter(Boolean).join("\n\n")
      || "No dreams or goals set yet. Generate general positive affirmations.";

    const styleInstructions = affirmationStylePrompt(
      styles.affirmationStyle,
      styles.affirmationCustomInstructions
    );

    const openai = getOpenAI();
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a life coach creating deeply personal affirmations rooted in the user's actual dreams and current goals.

STYLE INSTRUCTIONS - follow these exactly when writing each affirmation:
${styleInstructions}

Rules that always apply:
- Root every affirmation in one of the user's stated dreams or current active goals - don't invent new ones
- Prioritize big life dreams; use current goals when they are vision-worthy
- Write as though the dream or goal is already fully realized
- Make them specific and personal, not generic
- Generate exactly ${count} affirmations

Respond with this exact JSON: {"affirmations": ["...", ...]}`,
        },
        { role: "user", content: userContent },
      ],
      max_tokens: 600,
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0].message.content ?? '{"affirmations":[]}';
    try {
      const parsed = JSON.parse(raw);
      const suggestions:unknown = Array.isArray(parsed) ? parsed : parsed?.affirmations;
      return Array.isArray(suggestions) ? suggestions
        .filter((v):v is string => typeof v === "string" && !!v.trim())
        .slice(0,count) : [];
    } catch {
      return [];
    }
  },
});

export const insightsChat = action({
  args: {
    userId: v.id("users"),
    message: v.string(),
    history: v.array(v.object({ role: v.union(v.literal("user"),v.literal("assistant")), content: v.string() })),
  },
  handler: async (ctx, args): Promise<Answer> => {
    await requireActionOwner(ctx, args.userId);
    await ctx.runMutation(internal.rateLimits.checkAndConsume, { userId: args.userId, action: "insightsChat" });
    const reports = await ctx.runQuery(internal.aiInternal.getRecentReportsForInsights, {
      userId: args.userId,
    });

    const dailyContext = reports.daily
      .map((r: { date: string; responses: unknown }) =>
        `[Daily ${r.date}]\n${reportToText(r.responses)}`
      )
      .join("\n\n");

    const weeklyContext = reports.weekly
      .map((r: { weekStartDate: string; responses: unknown }) =>
        `[Weekly week-of ${r.weekStartDate}]\n${reportToText(r.responses)}`
      )
      .join("\n\n");

    const dataContext = [
      dailyContext ? `DAILY REPORTS (last 30):\n${dailyContext}` : "No daily reports yet.",
      weeklyContext ? `WEEKLY REPORTS (last 12):\n${weeklyContext}` : "No weekly reports yet.",
    ].join("\n\n---\n\n");

    const systemPrompt = `You are an AI accountability coach analyzing a user's daily and weekly reports.
Your job is to surface patterns, identify weak areas, celebrate wins, and help the user improve.

You have access to their recent report history below.

${dataContext}

---

RESPONSE FORMATTING RULES for the "message" field:
- Use ## for section headers (e.g. ## Strengths, ## Areas to Improve, ## Recommendation)
- Use bullet points (- ) for lists - never write long paragraph lists
- Keep paragraphs to 2 sentences max; break the rest into bullets
- Bold (**text**) key numbers, percentages, and pivotal insights
- Use a short opening sentence, then structured sections below it
- Never output a wall of paragraph text

RESPONSE FORMAT: Always respond with valid JSON in this exact shape:
{
  "message": "<your structured markdown response>",
  "chart": null | {
    "type": "bar" | "line" | "pie" | "radar",
    "title": "<chart title>",
    "description": "<1 sentence describing what the chart shows>",
    "data": <array of objects - see notes>,
    "xKey": "<field name for x-axis (bar/line only)>",
    "dataKeys": ["<y-axis field names (bar/line)>"],
    "nameKey": "<field for pie slice labels (pie only)>",
    "valueKey": "<field for pie values (pie only)>",
    "radarKeys": ["<numeric fields for radar (radar only)>"],
    "radarNameKey": "<category field for radar (radar only)>"
  }
}

Chart type guidance:
- Use "bar" for comparing categories/weeks/days (e.g. submission frequency per week)
- Use "line" for trends over time (e.g. daily mood scores)
- Use "pie" for proportions (e.g. problem categories)
- Use "radar" for multi-dimension comparisons (e.g. average scores across different life areas)
- Set chart to null when a chart wouldn't add meaningful value
- Only include a chart when the data actually supports it (e.g. 3+ data points)

If there is not enough data to answer meaningfully, say so in the message and set chart to null.`;

    const openai = getOpenAI();
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        ...args.history.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        { role: "user", content: args.message },
      ],
      max_tokens: 1000,
      response_format: { type: "json_object" },
    });

    return readAnswer(completion.choices[0].message.content ?? "");
  },
});

export const analyzeProblemResolution = action({
  args: { userId: v.id("users") },
  handler: async (ctx, args): Promise<{ analyzed: number }> => {
    await requireActionOwner(ctx, args.userId);
    const reports = await ctx.runQuery(internal.problems.getReportsForAnalysis, {
      userId: args.userId,
    });

    if (reports.length === 0) return { analyzed: 0 };

    // Extract unique problems (oldest first)
    type ProblemEntry = { title: string; solutions: string; firstSeen: string };
    const problemMap = new Map<string, ProblemEntry>();

    const sortedReports = [...reports].sort(
      (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date)
    );

    for (const report of sortedReports) {
      const responses = report.responses as Record<string, unknown>;
      if (!Array.isArray(responses?.problemsToSolve)) continue;
      for (const p of responses.problemsToSolve as Array<{ title: string; solutions: string }>) {
        if (typeof p?.title!=="string" || !p.title.trim()) continue;
        const key = p.title.trim().toLowerCase();
        if (!problemMap.has(key)) {
          problemMap.set(key, {
            title: p.title.trim(),
            solutions: p.solutions || "",
            firstSeen: report.date,
          });
        }
      }
    }

    if (problemMap.size === 0) return { analyzed: 0 };

    const problems = Array.from(problemMap.values());

    // Build resolution context from recent reports
    const contextLines: string[] = [];
    for (const report of reports) {
      const responses = report.responses as Record<string, unknown>;
      const solved = Array.isArray(responses?.problemsSolvedToday)
        ? (responses.problemsSolvedToday as string[]).filter(Boolean).join("; ")
        : "";
      const plan = typeof responses?.tomorrowPlan === "string" ? responses.tomorrowPlan : "";
      if (solved || plan) {
        contextLines.push(
          `${report.date}:\n  Solved today: ${solved || "none"}\n  Tomorrow's plan: ${plan || "none"}`
        );
      }
    }

    const openai = getOpenAI();
    let results: Array<{ problemTitle: string; aiResolved: boolean; aiEvidence: string }> = [];

    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are analyzing an accountability tracker to determine if problems have been resolved.
You'll receive a list of problems the user identified, and their daily reports showing what they solved and planned.
For each problem, determine if it was likely resolved based on explicit mentions or strong contextual evidence.

Respond with this exact JSON:
{
  "results": [
    {
      "problemTitle": "<exact problem title as given>",
      "aiResolved": true | false,
      "aiEvidence": "<1-2 sentence explanation citing specific evidence from the reports>"
    }
  ]
}`,
          },
          {
            role: "user",
            content: `Problems to analyze:\n${problems
              .map(
                (p, i) =>
                  `${i + 1}. "${p.title}" (first seen: ${p.firstSeen})\n   Proposed solutions: ${p.solutions || "none"}`
              )
              .join("\n")}\n\n---\n\nReport history (what was solved + tomorrow's plans):\n${
              contextLines.join("\n\n") || "No resolution data found in reports."
            }`,
          },
        ],
        max_tokens: 2000,
        response_format: { type: "json_object" },
      });

      const raw = completion.choices[0]?.message?.content;
      if (!raw) throw Error("Empty review");
      results = problemSuggestions(raw, problems.map(p=>p.title));
    } catch {
      throw Error("Could not review these reports.");
    }

    if (results.length > 0) {
      await ctx.runMutation(internal.problems.saveAnalysisResults, {
        userId: args.userId,
        results,
      });
    }

    return { analyzed: results.length };
  },
});

export const generateOnboardingAffirmations = action({
  args: {
    userId: v.id("users"),
    bio: v.string(),
    dreams: v.object({
      financial: v.optional(v.string()),
      health: v.optional(v.string()),
      relationships: v.optional(v.string()),
      other: v.optional(v.string()),
    }),
    yearlyGoal: v.string(),
  },
  handler: async (ctx, args) => {
    await requireActionOwner(ctx, args.userId);
    const dreamLines = Object.entries(args.dreams)
      .filter(([, v]) => v?.trim())
      .map(([cat, v]) => `- [${cat}] ${v}`);

    const context = [
      args.bio ? `About me: ${args.bio}` : "",
      dreamLines.length ? `My dreams:\n${dreamLines.join("\n")}` : "",
      args.yearlyGoal ? `This year's focus: ${args.yearlyGoal}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const openai = getOpenAI();
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a life coach creating deeply personal affirmations for someone just starting their accountability journey.

Each affirmation MUST follow this exact pattern:
"I am so happy and grateful that I am [restate the dream as a present reality]"

Rules:
- Root every affirmation directly in one of the user's stated dreams - don't invent new goals
- Write as though the dream is already fully realized
- Keep each to one sentence, specific and joyful
- Generate exactly 5 affirmations

Respond with this exact JSON: {"affirmations": ["I am so happy and grateful that I am ...", ...]}`,
        },
        { role: "user", content: context || "Generate 5 powerful positive affirmations." },
      ],
      max_tokens: 400,
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0].message.content ?? '{"affirmations":[]}';
    let affirmations: string[] = [];
    try {
      const parsed = JSON.parse(raw);
      affirmations = Array.isArray(parsed) ? parsed : (parsed.affirmations ?? []);
    } catch {
      affirmations = [];
    }

    for (const text of affirmations) {
      if (text?.trim()) {
        await ctx.runMutation(internal.affirmations.internalAdd, {
          userId: args.userId,
          text: text.trim(),
          source: "ai",
        });
      }
    }

    return affirmations;
  },
});

async function doGenerateVisualizations(
  ctx: import("./_generated/server").ActionCtx,
  userId: import("./_generated/dataModel").Id<"users">,
  date: string,
  force: boolean
):Promise<void> {
  const existing = await ctx.runQuery(internal.aiInternal.getVisualizationForDate, { userId, date });
  if (!force && existing?.scenarios.length) return;

  const [goals, problems, styles] = await Promise.all([
    ctx.runQuery(internal.aiInternal.getGoalsForVisualization, { userId }),
    ctx.runQuery(internal.aiInternal.getProblemsForVisualization, { userId }),
    ctx.runQuery(internal.aiInternal.getUserStyles, { userId }),
  ]);

  const contextParts: string[] = [];

  const dreamsMap = goals.dreams as Record<string, string[]>;
  const dreamLines: string[] = [];
  const categoryLabels: Record<string, string> = {
    financial: "Financial dream",
    health: "Health dream",
    relationships: "Relationships dream",
    other: "Dream",
  };
  for (const [cat, titles] of Object.entries(dreamsMap)) {
    for (const t of titles) dreamLines.push(`- [${categoryLabels[cat]}] ${t}`);
  }
  if (dreamLines.length) contextParts.push(`Life dreams:\n${dreamLines.join("\n")}`);

  const goalLines = [
    ...(goals.yearly as string[]).map((t) => `- [this year] ${t}`),
    ...(goals.monthly as string[]).map((t) => `- [this month] ${t}`),
    ...(goals.weekly as string[]).map((t) => `- [this week] ${t}`),
  ];
  if (goalLines.length) contextParts.push(`Current goals:\n${goalLines.join("\n")}`);

  if ((problems as string[]).length)
    contextParts.push(
      `Current challenges to overcome:\n${(problems as string[]).map((p) => `- ${p}`).join("\n")}`
    );

  const vizStyleInstructions = visualizationStylePrompt(
    styles.visualizationStyle,
    styles.visualizationCustomInstructions
  );

  const openai = getOpenAI();
  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: `You are creating intensely personal 60-second visualization scenarios for a daily mental rehearsal practice.

STYLE INSTRUCTIONS - follow these exactly for every scenario:
${vizStyleInstructions}

Rules that always apply:
- Draw directly from the user's actual dreams, goals, or problems - not generic positivity
- Frame problems as the moment they are fully solved (not the struggle)
- Cover a mix of their dreams AND problems across the 10 scenarios
- Each scenario title should be short and evocative (4-6 words)
- Generate exactly 10 scenarios

Respond with exactly this JSON:
{
  "scenarios": [
    { "title": "Short evocative title (4-6 words)", "description": "3-4 sentence scene." }
  ]
}`,
      },
      {
        role: "user",
        content: contextParts.length
          ? contextParts.join("\n\n")
          : "No dreams set yet. Generate 10 sensory-immersive success visualization scenarios for someone building their ideal life.",
      },
    ],
    max_tokens: 2500,
    response_format: { type: "json_object" },
  });

  const raw = completion.choices[0].message.content ?? '{"scenarios":[]}';
  let scenarios: { title: string; description: string }[] = [];
  try {
    const parsed = JSON.parse(raw);
    scenarios = parsed.scenarios ?? [];
  } catch {
    scenarios = [];
  }

  if (!Array.isArray(scenarios) || !scenarios.length) throw Error("No scenes returned.");
  await ctx.runMutation(internal.aiInternal.saveVisualizationScenarios, {
    userId,
    date,
    expectedGeneration: existing?.generatedAt ?? 0,
    expectedCompletions: existing?.completedIndexes.length ?? 0,
    scenarios: scenarios.slice(0, 10),
  });
}

export const regenerateWeeklyInsight = action({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await requireActionOwner(ctx, args.userId);
    await ctx.runMutation(internal.rateLimits.checkAndConsume, { userId: args.userId, action: "regenerateWeeklyInsight" });
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now);
    monday.setDate(diff);
    const weekStartDate = monday.toISOString().split("T")[0];
    await ctx.runAction(internal.ai.generateWeeklyInsight, { userId: args.userId, weekStartDate, requested:true });
  },
});

export const generateVisualizations = action({
  args: { userId: v.id("users"), date: v.optional(v.string()), force: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    await requireActionOwner(ctx, args.userId);
    await ctx.runMutation(internal.rateLimits.checkAndConsume, { userId: args.userId, action: "generateVisualizations" });
    const today = args.date ?? new Date().toISOString().split("T")[0];
    const noon = Date.parse(today + "T12:00:00Z");
    if (!Number.isFinite(noon) || new Date(noon).toISOString().slice(0,10) !== today ||
        Math.abs(noon - Date.now()) > 27 * 3600000) throw Error("Invalid local date");
    await doGenerateVisualizations(ctx, args.userId, today, args.force ?? false);
  },
});

export const generateInspirations = action({
  args: { userId: v.id("users"), force: v.optional(v.boolean()), date: v.optional(v.string()) },
  handler: async (ctx, args): Promise<Array<{title:string; principle:string; story:string}>> => {
    await requireActionOwner(ctx, args.userId);
    const now = Date.now();
    const today = args.date ?? new Date(now).toISOString().slice(0,10);
    const localNoon = Date.parse(today+"T12:00:00Z");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(today) || !Number.isFinite(localNoon)
      || new Date(localNoon).toISOString().slice(0,10)!==today || Math.abs(localNoon-now) > 27*3600000)
      throw Error("Invalid local date");

    const existing = await ctx.runQuery(internal.aiInternal.getInspirationForDate, {
      userId: args.userId,
      date: today,
    });
    if (!args.force && existing?.stories.length) return existing.stories;
    await ctx.runMutation(internal.rateLimits.checkAndConsume, {
      userId: args.userId,
      action: "inspiration",
    });

    const [reports, goals, problems] = await Promise.all([
      ctx.runQuery(internal.aiInternal.getRecentReportsForInsights, { userId: args.userId }),
      ctx.runQuery(internal.aiInternal.getGoalsForVisualization, { userId: args.userId }),
      ctx.runQuery(internal.aiInternal.getProblemsForVisualization, { userId: args.userId }),
    ]);

    const contextParts: string[] = [];

    const dreamsMap = goals.dreams as Record<string, string[]>;
    const dreamLines: string[] = [];
    for (const [cat, titles] of Object.entries(dreamsMap)) {
      for (const t of titles) dreamLines.push(`- [${cat}] ${t}`);
    }
    if (dreamLines.length) contextParts.push(`Life dreams:\n${dreamLines.join("\n")}`);

    const goalLines = [
      ...(goals.yearly as string[]).map((t) => `- [yearly] ${t}`),
      ...(goals.monthly as string[]).map((t) => `- [monthly] ${t}`),
      ...(goals.weekly as string[]).map((t) => `- [weekly] ${t}`),
    ];
    if (goalLines.length) contextParts.push(`Active goals:\n${goalLines.join("\n")}`);

    if ((problems as string[]).length) {
      contextParts.push(`Current challenges:\n${(problems as string[]).map((p) => `- ${p}`).join("\n")}`);
    }

    const recentDailyText = (reports.daily as { date: string; responses: unknown }[])
      .slice(0, 10)
      .map((r) => {
        const res = r.responses as Record<string, unknown>;
        const parts: string[] = [];
        if (typeof res?.emotionalDrain === "string" && res.emotionalDrain.trim()) {
          parts.push(`emotional drain: ${res.emotionalDrain}`);
        }
        if (typeof res?.dayActivity === "string" && res.dayActivity.trim()) {
          parts.push(`activity: ${res.dayActivity.slice(0, 120)}`);
        }
        return parts.length ? `[${r.date}] ${parts.join(" | ")}` : null;
      })
      .filter(Boolean)
      .join("\n");
    if (recentDailyText) contextParts.push(`Recent patterns:\n${recentDailyText}`);

    const userContext = contextParts.join("\n\n") || "No data yet - generate general Napoleon Hill wisdom stories.";

    const PRINCIPLES = [
      "Focus",
      "Momentum",
      "Resilience",
      "Perspective",
      "Discipline",
      "Relationships",
      "Energy",
      "Clarity",
      "Courage",
      "Growth",
    ];

    const openai = getOpenAI();
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a sharp, direct personal coach who knows this person's goals, struggles, and patterns from their daily reports.

Write exactly 5 short reflections (60-90 words each). Each reflection must:
1. Speak directly to ONE real pattern, tension, or opportunity visible in their data
2. Be written in second person ("You…") - like a trusted mentor talking to them directly
3. Reference their ACTUAL situation - specific enough to feel personal, not generic
4. Offer a concrete reframe, honest observation, or clear next step
5. Be grounded and practical - no metaphors, no fictional stories, no inspirational clichés

Choose 5 different themes from: ${PRINCIPLES.join(", ")}

USER CONTEXT:
${userContext}

TONE: Direct and warm. Like a coach who respects the person enough to tell them the truth. Not a cheerleader, not a philosopher - just someone who sees clearly and says it plainly.

Respond with this exact JSON:
{
  "stories": [
    {
      "title": "Short direct title (3-5 words)",
      "principle": "The theme",
      "story": "The reflection text (60-90 words)"
    }
  ]
}`,
        },
        { role: "user", content: "Generate today's 5 wisdom stories." },
      ],
      max_tokens: 3000,
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0].message.content ?? '{"stories":[]}';
    let stories: { title: string; principle: string; story: string }[] = [];
    try {
      const parsed = JSON.parse(raw);
      stories = parsed.stories ?? [];
    } catch {
      stories = [];
    }

    if (Array.isArray(stories) && stories.length > 0) {
      await ctx.runMutation(internal.aiInternal.saveInspiration, {
        expectedGeneration: existing?.generatedAt ?? 0,
        userId: args.userId,
        date: today,
        stories: stories.slice(0, 5),
      });
    }

    return stories;
  },
});

export const generateMorningBrief = action({
  args: { userId: v.id("users") },
  handler: async (ctx, args): Promise<string | null> => {
    await requireActionOwner(ctx, args.userId);

    const today = new Date().toISOString().split("T")[0];

    const existing = await ctx.runQuery(internal.aiInternal.getDailyBriefInternal, {
      userId: args.userId,
      date: today,
    });
    if (existing) return existing.content;

    const reports = await ctx.runQuery(internal.aiInternal.getRecentReportsForInsights, {
      userId: args.userId,
    });

    const recentText = (reports.daily as { date: string; responses: unknown }[])
      .slice(0, 7)
      .map((r) => {
        const res = r.responses as Record<string, unknown>;
        const parts: string[] = [];
        if (typeof res?.dayActivity === "string" && res.dayActivity.trim())
          parts.push(`activity: ${res.dayActivity.slice(0, 150)}`);
        if (typeof res?.emotionalDrain === "string" && res.emotionalDrain.trim())
          parts.push(`drain: ${res.emotionalDrain.slice(0, 100)}`);
        if (typeof res?.tomorrowPlan === "string" && res.tomorrowPlan.trim())
          parts.push(`plan: ${res.tomorrowPlan.slice(0, 100)}`);
        if (Array.isArray(res?.problemsToSolve) && res.problemsToSolve.length > 0)
          parts.push(`problems: ${(res.problemsToSolve as Array<{ title?: string }>).map((p) => p.title).filter(Boolean).join(", ")}`);
        return parts.length ? `[${r.date}] ${parts.join(" | ")}` : null;
      })
      .filter(Boolean)
      .join("\n");

    if (!recentText) return null;

    const openai = getOpenAI();
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a wise, direct mentor who has been reading this person's journal.
Write ONE sentence (max 28 words) that is specific and personally grounded in what they've actually been working on.

Rules:
- Reference a concrete pattern, pending item, win, or tension from their recent entries
- Do NOT be generic, motivational-poster-ish, or give unsolicited life advice
- Speak like a trusted friend who has read their journal, not a life coach
- No greetings, no "you've been", no "remember to" - just the observation or reminder
- Do not start with "You" - vary the opening

Good examples:
"Three days of mentioning the deployment issue - it's still waiting."
"The plan from Tuesday hasn't shown up since. Worth revisiting today."
"Six straight days. The version of you from last year is watching."`,
          },
          { role: "user", content: recentText },
        ],
        max_tokens: 60,
      });

      const content = completion.choices[0].message.content?.trim() ?? null;
      if (content) {
        await ctx.runMutation(internal.aiInternal.saveDailyBrief, {
          userId: args.userId,
          date: today,
          content,
        });
      }
      return content;
    } catch (err) {
      console.error("generateMorningBrief failed:", err);
      return null;
    }
  },
});

// Internal version of generateMorningBrief - called by cron, no auth context required.
// Richer than the dashboard's on-demand version: includes yesterday's plan, goals, and calendar.
export const generateMorningBriefInternal = internalAction({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, { userId, date }) => {
    const existing = await ctx.runQuery(internal.aiInternal.getDailyBriefInternal, { userId, date });
    if (existing) return;

    const [reports, calendarRows] = await Promise.all([
      ctx.runQuery(internal.aiInternal.getRecentReportsForInsights, { userId }),
      ctx.runQuery(internal.integrations.getConnectedPlatformsInternal, { userId }),
    ]);

    const daily = (reports.daily as { date: string; responses: unknown }[]).slice(0, 7);
    if (daily.length === 0) return;

    // Pull yesterday's committed plan specifically
    const yesterday = daily[0];
    const yesterdayPlan = (yesterday?.responses as Record<string, unknown>)?.tomorrowPlan;
    const yesterdayPlanStr =
      typeof yesterdayPlan === "string" && yesterdayPlan.trim()
        ? yesterdayPlan.trim()
        : null;

    // Build recent context lines
    const recentLines = daily
      .map((r) => {
        const res = r.responses as Record<string, unknown>;
        const parts: string[] = [];
        if (typeof res?.dayActivity === "string" && res.dayActivity.trim())
          parts.push(`day: ${res.dayActivity.slice(0, 120)}`);
        if (typeof res?.emotionalDrain === "string" && res.emotionalDrain.trim())
          parts.push(`energy: ${res.emotionalDrain.slice(0, 80)}`);
        if (Array.isArray(res?.problemsToSolve) && res.problemsToSolve.length > 0)
          parts.push(`problems: ${(res.problemsToSolve as Array<{ title?: string }>).map((p) => p.title).filter(Boolean).join(", ")}`);
        return parts.length ? `[${r.date}] ${parts.join(" | ")}` : null;
      })
      .filter(Boolean)
      .join("\n");

    // Fetch calendar events if connected - best effort
    let calendarContext = "";
    if (calendarRows.includes("googlecalendar")) {
      try {
        const events = await ctx.runAction(internal.ai.fetchCalendarEventsInternal, { userId, date });
        if (events && events.length > 0) {
          calendarContext = `\nToday's calendar: ${events.map((e: { title: string; time: string }) => `${e.title} at ${e.time}`).join("; ")}`;
        }
      } catch {
        // calendar fetch is best-effort
      }
    }

    const userMessage = [
      yesterdayPlanStr ? `Yesterday's plan: "${yesterdayPlanStr}"` : "",
      calendarContext,
      `Recent entries:\n${recentLines}`,
    ]
      .filter(Boolean)
      .join("\n");

    const openai = getOpenAI();
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an accountability coach writing a sharp morning brief - 2 to 3 sentences.

Rules:
- If yesterday's plan is provided, open by referencing it directly: did they follow through, or is it still waiting?
- Mention today's calendar obligations if relevant to their goals or patterns
- Close with one observation grounded in their actual recent entries - a pattern, a tension, a win
- Never use motivational-poster language. No "you've got this", no "stay focused"
- Sound like a trusted mentor who has read their journal, not a generic AI coach
- Do not start with "You". Do not use bullet points.`,
          },
          { role: "user", content: userMessage },
        ],
        max_tokens: 120,
      });

      const content = completion.choices[0].message.content?.trim() ?? null;
      if (content) {
        await ctx.runMutation(internal.aiInternal.saveDailyBrief, { userId, date, content });
      }
    } catch (err) {
      console.error("generateMorningBriefInternal failed:", err);
    }
  },
});

// Fetches today's Google Calendar events via Composio - returns simplified event list.
export const fetchCalendarEventsInternal = internalAction({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, { userId, date }): Promise<{ title: string; time: string }[]> => {
    const integration = await ctx.runQuery(internal.integrations.getIntegrationByPlatform, {
      userId,
      platform: "googlecalendar",
    });
    if (!integration?.composioConnectionId) return [];

    const composioApiKey = process.env.COMPOSIO_API_KEY;
    if (!composioApiKey) return [];

    const timeMin = `${date}T00:00:00Z`;
    const timeMax = `${date}T23:59:59Z`;

    try {
      const res = await fetch("https://backend.composio.dev/api/v1/actions/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": composioApiKey },
        body: JSON.stringify({
          action: "GOOGLECALENDAR_LIST_EVENTS",
          connectedAccountId: integration.composioConnectionId,
          input: { calendarId: "primary", timeMin, timeMax, maxResults: 8, singleEvents: true, orderBy: "startTime" },
        }),
      });
      if (!res.ok) return [];
      const data = await res.json();
      const items: Array<{ summary?: string; start?: { dateTime?: string; date?: string } }> =
        data?.data?.items ?? data?.response_data?.items ?? data?.items ?? [];
      return items.slice(0, 8).map((e) => ({
        title: e.summary ?? "Untitled",
        time: e.start?.dateTime
          ? new Date(e.start.dateTime).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })
          : "All day",
      }));
    } catch {
      return [];
    }
  },
});

// Public action: client calls this to refresh and return today's calendar events.
export const fetchCalendarEvents = action({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args): Promise<{ title: string; time: string }[]> => {
    await requireActionOwner(ctx, args.userId);
    return ctx.runAction(internal.ai.fetchCalendarEventsInternal, args);
  },
});

export const generateVisualizationsInternal = internalAction({
  args: { userId: v.id("users"), date: v.string() },
  handler: async (ctx, args) => {
    await doGenerateVisualizations(ctx, args.userId, args.date, false);
  },
});

export const chat = action({
  args: {
    userId: v.id("users"),
    message: v.string(),
    history: v.array(v.object({ role: v.union(v.literal("user"),v.literal("assistant")), content: v.string() })),
  },
  handler: async (ctx, args) => {
    await requireActionOwner(ctx, args.userId);
    await ctx.runMutation(internal.rateLimits.checkAndConsume, { userId: args.userId, action: "chat" });
    const embedding = await getEmbedding(args.message);

    const [dailyResults, weeklyResults] = await Promise.all([
      ctx.vectorSearch("dailyReports", "by_embedding", {
        vector: embedding,
        limit: 5,
        filter: (q) => q.eq("userId", args.userId),
      }),
      ctx.vectorSearch("weeklyReports", "by_embedding", {
        vector: embedding,
        limit: 3,
        filter: (q) => q.eq("userId", args.userId),
      }),
    ]);

    const contextDocs: string[] = [];
    for (const r of dailyResults) {
      const doc = await ctx.runQuery(internal.aiInternal.getDailyReportInternal, {
        reportId: r._id,
      });
      if (doc?.userId === args.userId)
        contextDocs.push(
          `[Daily report ${doc.date}]\n${reportToText(doc.responses)}`
        );
    }
    for (const r of weeklyResults) {
      const doc = await ctx.runQuery(internal.aiInternal.getWeeklyReportInternal, {
        reportId: r._id,
      });
      if (doc?.userId === args.userId)
        contextDocs.push(
          `[Weekly report week of ${doc.weekStartDate}]\n${reportToText(doc.responses)}`
        );
    }

    const context = contextDocs.length
      ? `Relevant reports from your history:\n\n${contextDocs.join("\n\n")}`
      : "No relevant past reports found.";

    const openai = getOpenAI();
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a helpful accountability assistant. You have access to the user's report history. Use it to answer their questions thoughtfully.\n\n${context}`,
        },
        ...args.history.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        { role: "user", content: args.message },
      ],
      max_tokens: 500,
    });

    return completion.choices[0].message.content ?? "";
  },
});

export const generateSubmitCallback = action({
  args: { userId: v.id("users"), reportText: v.string(), date: v.string() },
  handler: async (ctx, args): Promise<string> => {
    await requireActionOwner(ctx, args.userId);
    if (!process.env.OPENAI_API_KEY) return "";

    const openai = getOpenAI();
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a wise mentor who just read someone's daily journal entry.
Write ONE sentence (max 20 words) that makes them feel genuinely seen - a specific observation, not generic praise.

Rules:
- Reference something CONCRETE from their entry (a person, problem, plan, or feeling)
- Never start with "You" - vary the opening
- No life coach language, no "great job", no hollow affirmations
- Tone: like a trusted friend who actually read it
- If the entry is sparse, write something honest about beginning the habit

Examples of good responses:
"The investor meeting has been on your list four days running - tomorrow might be the day."
"Three problems named, two with solutions. That's not nothing."
"Starting is harder than continuing. You started today."`,
          },
          {
            role: "user",
            content: `Today's entry (${args.date}):\n${args.reportText.slice(0, 1500)}`,
          },
        ],
        max_tokens: 50,
        temperature: 0.7,
      });
      return completion.choices[0].message.content?.trim() ?? "";
    } catch {
      return "";
    }
  },
});

export const analyzeGoalHealth = action({
  args: { userId: v.id("users"), reportText: v.string() },
  handler: async (ctx, args): Promise<{
    touched: Array<{ goalTitle: string; evidence: string }>;
    dark: string[];
    encouragement: string;
  }> => {
    await requireActionOwner(ctx, args.userId);

    const [goals, recentDates] = await Promise.all([
      ctx.runQuery(internal.aiInternal.getActiveGoalsForHealth, { userId: args.userId }),
      ctx.runQuery(internal.aiInternal.getRecentReportDatesForGoalHealth, { userId: args.userId }),
    ]);

    if (!goals.length || !process.env.OPENAI_API_KEY) return { touched: [], dark: [], encouragement: "" };

    const openai = getOpenAI();

    const prompt = `You are analyzing a daily report to see which goals were worked on.

Active goals:
${goals.map((g, i) => `${i + 1}. [${g.category}] ${g.title}`).join("\n")}

Today's report text:
"${args.reportText.slice(0, 2000)}"

Last 7 days of reports context (for detecting goals that "went dark"):
${(recentDates as Array<{ date: string; text: string }>).map((r) => `${r.date}: ${r.text.slice(0, 200)}`).join("\n")}

Respond with JSON:
{
  "touched": [{ "goalTitle": string, "evidence": string (10 words max showing what they did) }],
  "dark": [string] (goal titles not mentioned in ANY of the last 7 days),
  "encouragement": string (one sentence, specific and personal, max 20 words)
}

Only include a goal in "touched" if there's CLEAR evidence in today's report. Be strict.
Only include a goal in "dark" if it genuinely hasn't appeared for 7+ days AND it's not today's touched goals.
Keep dark list to max 2 goals.`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 400,
      });

      const result = JSON.parse(response.choices[0].message.content ?? "{}");
      return {
        touched: ((result.touched ?? []) as Array<{ goalTitle: string; evidence: string }>).slice(0, 5),
        dark: ((result.dark ?? []) as string[]).slice(0, 2),
        encouragement: (result.encouragement ?? "") as string,
      };
    } catch {
      return { touched: [], dark: [], encouragement: "" };
    }
  },
});

export const generateSundayWeekDraft = internalAction({
  args: { userId: v.id("users"), weekStartDate: v.string() },
  handler: async (ctx, args): Promise<void> => {
    // Don't re-generate if already done for this week
    const existing = await ctx.runQuery(internal.aiInternal.getWeekDraftInternal, {
      userId: args.userId,
      weekStartDate: args.weekStartDate,
    });
    if (existing) return;

    // Fetch the 7 daily reports for this week
    const weekData = await ctx.runQuery(internal.aiInternal.getWeekReportsForInsight, {
      userId: args.userId,
      weekStartDate: args.weekStartDate,
    });

    const dailyReports = weekData.daily as Array<{ date: string; responses: unknown }>;
    if (dailyReports.length === 0) return;

    const dailyText = dailyReports
      .map((r) => {
        const res = r.responses as Record<string, unknown>;
        const parts: string[] = [];
        if (typeof res?.dayActivity === "string" && res.dayActivity.trim())
          parts.push(res.dayActivity.slice(0, 200));
        if (typeof res?.tomorrowPlan === "string" && res.tomorrowPlan.trim())
          parts.push(`plan: ${res.tomorrowPlan.slice(0, 100)}`);
        if (Array.isArray(res?.problemsToSolve))
          parts.push(
            `problems: ${(res.problemsToSolve as Array<{ title?: string }>)
              .map((p) => p.title)
              .filter(Boolean)
              .join(", ")}`
          );
        return parts.length ? `[${r.date}] ${parts.join(" | ")}` : null;
      })
      .filter(Boolean)
      .join("\n");

    const openai = getOpenAI();
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are summarizing a person's week from their daily journal entries.
Write exactly 3 short bullets (max 12 words each) capturing the most significant things from their week:
- 1 bullet on what they worked on / accomplished
- 1 bullet on a challenge or pattern observed
- 1 bullet on energy or forward momentum

Rules:
- Be specific - reference actual things from the entries, not generic observations
- Write in first-person past tense ("Shipped the dashboard feature", "Struggled with the investor meeting")
- No fluff, no life-coach language
- If a week is sparse, still write 3 bullets from what's available

Return JSON: { "bullets": ["bullet 1", "bullet 2", "bullet 3"] }`,
          },
          { role: "user", content: dailyText },
        ],
        max_tokens: 200,
        temperature: 0.4,
      });

      const result = JSON.parse(completion.choices[0].message.content ?? "{}");
      const bullets = (result.bullets ?? []) as string[];
      if (bullets.length > 0) {
        await ctx.runMutation(internal.aiInternal.saveWeekDraft, {
          userId: args.userId,
          weekStartDate: args.weekStartDate,
          bullets: bullets.slice(0, 5),
        });
      }
    } catch (err) {
      console.error("generateSundayWeekDraft failed:", err);
    }
  },
});

export const analyzeEnergy = action({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await requireActionOwner(ctx, args.userId);
    const reports = await ctx.runQuery(internal.aiInternal.getRecentReportsForEnergy, {
      userId: args.userId,
      limit: 90,
    });

    type DailyReport = { date: string; responses: unknown };
    const filtered = (reports as DailyReport[]).filter((r) => {
      const res = r.responses as Record<string, unknown>;
      return typeof res?.emotionalDrain === "string" && res.emotionalDrain.trim().length > 0;
    });

    if (filtered.length === 0) return { skipped: true };

    const entries = filtered
      .map((r) => {
        const res = r.responses as Record<string, unknown>;
        return `Date: ${r.date}\nEmotional energy entry: ${(res.emotionalDrain as string).trim()}`;
      })
      .join("\n\n");

    const openai = getOpenAI();
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are an energy pattern analyst. Analyze the user's daily emotional energy entries and return JSON in this exact shape:
{
  "dayScores": [
    { "date": "YYYY-MM-DD", "score": <1-10 integer, 1=completely drained, 10=fully energized>, "keywords": ["<1-3 key themes from this entry>"] }
  ],
  "drainFactors": [
    { "factor": "<concise label for what drains energy>", "count": <how many entries mention this> }
  ],
  "rechargeFactors": [
    { "factor": "<concise label for what restores energy>", "count": <how many entries mention this> }
  ]
}

Rules:
- Score each day based solely on its entry: negative/draining entries score 1-4, neutral entries 5-6, positive/energizing entries 7-10.
- Extract up to 8 drain factors and up to 8 recharge factors, sorted by count descending.
- Drain factors = things that consistently drain or exhaust the user.
- Recharge factors = things that restore, energize, or uplift the user.
- Keywords per day: 1-3 short tags (e.g. "meetings", "exercise", "conflict").
- Return only the JSON object, no extra keys.`,
        },
        {
          role: "user",
          content: `Here are my daily emotional energy entries:\n\n${entries}`,
        },
      ],
    });

    const raw = completion.choices[0].message.content ?? "{}";
    let parsed: {
      dayScores?: { date: string; score: number; keywords: string[] }[];
      drainFactors?: { factor: string; count: number }[];
      rechargeFactors?: { factor: string; count: number }[];
    };
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = {};
    }

    await ctx.runMutation(internal.aiInternal.saveEnergyAnalysis, {
      userId: args.userId,
      dayScores: parsed.dayScores ?? [],
      drainFactors: parsed.drainFactors ?? [],
      rechargeFactors: parsed.rechargeFactors ?? [],
    });

    return { ok: true };
  },
});

// ── Parse natural-language goals ──────────────────────────────────────────────

export const parseGoalsFromText = action({
  args: { userId: v.id("users"), text: v.string() },
  handler: async (ctx, args): Promise<{ title: string; category: "weekly" | "monthly" | "quarterly" | "yearly" }[]> => {
    await requireActionOwner(ctx, args.userId);
    const openai = getOpenAI();
    const today = new Date().toISOString().split("T")[0];
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You extract and categorize goals from natural language. Today is ${today}.
Return JSON: { "goals": [{ "title": "<concise goal, max 8 words>", "category": "weekly"|"monthly"|"quarterly"|"yearly" }] }

Category rules:
- weekly: "this week", "by Friday", "by end of week", specific short tasks
- monthly: "this month", "by end of month", month-scoped objectives
- quarterly: "this quarter", "Q2", "next 3 months"
- yearly: "this year", "by end of year", big life/career/financial goals

If ambiguous: small concrete tasks → weekly, medium projects → monthly, big aspirations → yearly.
Rewrite titles as clean action phrases. No periods. Max 10 goals total.`,
        },
        { role: "user", content: args.text },
      ],
      max_tokens: 400,
      temperature: 0.3,
    });

    const raw = completion.choices[0].message.content ?? "{}";
    let result: { goals?: unknown[] } = {};
    try { result = JSON.parse(raw); } catch { result = {}; }
    const goals = (result.goals ?? []) as { title: string; category: string }[];
    const valid = ["weekly", "monthly", "quarterly", "yearly"];
    const parsed = goals.filter((g) => valid.includes(g.category)) as {
      title: string;
      category: "weekly" | "monthly" | "quarterly" | "yearly";
    }[];

    for (const g of parsed) {
      await ctx.runMutation(internal.goals.addInternal, {
        userId: args.userId,
        category: g.category,
        title: g.title,
      });
    }

    return parsed;
  },
});

// ── Parse vision → affirmations ───────────────────────────────────────────────

export const parseVisionToAffirmations = action({
  args: { userId: v.id("users"), text: v.string() },
  handler: async (ctx, args): Promise<string[]> => {
    await requireActionOwner(ctx, args.userId);
    if (!args.text.trim() || args.text.length>4000) throw Error("Write a vision of up to 4,000 characters.");
    await ctx.runMutation(internal.rateLimits.checkAndConsume,{userId:args.userId,action:"affirmations"});
    const openai = getOpenAI();
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `Transform a personal vision into 3-5 powerful affirmations. Return JSON: { "affirmations": ["...", ...] }

Rules:
- Present tense - written as if already true, not future
- Specific to their actual vision, never generic
- Begin each with "I am", "I have", "I attract", "I create", or "I live"
- Max 15 words each
- No "I will" - only present ownership`,
        },
        { role: "user", content: args.text },
      ],
      max_tokens: 250,
      temperature: 0.6,
    });

    const raw = completion.choices[0].message.content ?? "{}";
    let result: { affirmations?: unknown[] } = {};
    try { result = JSON.parse(raw); } catch { result = {}; }
    // Both generators return proposals. Only the explicit accept action
    // can add anything to the learner's practice.
    return Array.isArray(result.affirmations) ? result.affirmations
      .filter((value):value is string => typeof value==="string" && !!value.trim())
      .slice(0,5) : [];
  },
});

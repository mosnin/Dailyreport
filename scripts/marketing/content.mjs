// Reports copy for the owner's Poggle theme. Keep all article and example data public and fictional.
export const hero = ["Keep a daily report.", "See what changes."];
export const lead = [
  "Write down what you did, track your progress",
  "and put what you learn to the test.",
];
export const story =
  "You spent three evenings studying French. When someone asks for directions, can you answer without looking at your notes?";
export const steps = [
  ["Write it down", "What did you work on? Where did you get stuck?"],
  ["Track your practice", "Log the minutes against your weekly goal."],
  ["Try it for yourself", "Use a new question to check what you know."],
].map(([title, body]) => ({ title, body }));

export const examples = [
  {
    title: "Daily report",
    body: "Practiced giving directions in French.",
    proof:
      "I could explain a left turn, but I paused at the word for intersection. Tomorrow I’ll try a different route.",
  },
  {
    title: "Practice goal",
    body: "90 of 90 minutes this week.",
    proof:
      "Monday, Wednesday and Friday each added 30 minutes. The time goal is complete.",
  },
  {
    title: "New conversation",
    body: "Describe a route you haven’t practiced.",
    proof:
      "A visitor asks how to get from the market to the station. Give the directions in French without checking your notes.",
  },
];
export const capabilities = [
  [
    "Daily reports",
    "Pick up where you stopped",
    "Write a reflection and a plan for tomorrow. Add your own questions when there’s something you want to revisit.",
  ],
  [
    "Progress trackers",
    "Measure something you care about",
    "Set a target in minutes, pages or repetitions. Record an entry and watch the trend change.",
  ],
  [
    "Calendar",
    "Find the day it clicked",
    "Open any saved day to see what you tried. Edit a detail or look back on the whole week.",
  ],
  [
    "Applied IQ",
    "Check what you remember",
    "Choose a field, follow the map of related ideas and review evidence from your last assessment.",
  ],
].map(([label, title, body]) => ({ label, title, body }));

export const connections = [
  ["Claude Code", "Turn a conversation about your day into a report draft."],
  ["Codex", "Review your practice log and decide what to try next."],
  ["Cursor", "Write down a lesson while the work is still fresh."],
  ["Report history", "Read the last entry before saving a revision."],
  [
    "MCP",
    "Give each assistant a separate connection with its own permissions.",
  ],
  [
    "Streamable HTTP",
    "Connect directly from clients that accept a URL and a bearer token.",
  ],
  ["Local client", "Use the Reports stdio bridge with a desktop assistant."],
  [
    "Access controls",
    "Review connections and revoke one without affecting the others.",
  ],
].map(([name, body]) => ({ name, body }));

export const checks = [
  [
    "Pass",
    "You gave complete directions on an unfamiliar route without hints.",
    "Keep this example as evidence.",
  ],
  [
    "Hold",
    "You finished the practice sessions and haven’t tried a new route yet.",
    "The next step is a fresh question.",
  ],
  [
    "Fail",
    "You switched left and right at the second turn.",
    "Practice the missed step and try a different route.",
  ],
];

export const filters = [
  {
    id: "contact",
    label: "Breakthroughs",
    hint: "Something finally made sense",
  },
  {
    id: "public",
    label: "Open questions",
    hint: "Something you want to investigate",
  },
  { id: "legal", label: "Obstacles", hint: "Something that slowed you down" },
];

export const modes = [
  {
    name: "Report",
    monthly: "Write",
    annual: "Review",
    blurb: "Start with two questions and make the rest your own.",
    features: [
      "Daily reflections",
      "Tomorrow’s plan",
      "Custom questions",
      "Saved entries by date",
    ],
    cta: "Open daily report",
    href: "/reports/daily",
  },
  {
    name: "Progress",
    monthly: "Track",
    annual: "Compare",
    featured: true,
    blurb: "Follow a goal from your first entry through the whole week.",
    features: [
      "Personal targets",
      "Daily values",
      "Weekly trends",
      "Tracker history",
    ],
    cta: "Open trackers",
    href: "/trackers",
  },
  {
    name: "Education",
    monthly: "Study",
    annual: "Reflect",
    blurb: "Connect your practice to a curriculum you can explore.",
    features: [
      "Study sessions",
      "Curriculum map",
      "Practice questions",
      "Assessment evidence",
    ],
    cta: "Open Applied IQ",
    href: "/learn",
  },
];

export const faq = [
  [
    "Where do I start?",
    "Open your daily report and write one thing you did today and one thing to try tomorrow. Add a tracker when there’s something you want to measure.",
  ],
  [
    "How do I find my existing reports?",
    "Sign in with your original Reports email. Open Calendar and choose a date, or open Weekly report to look back on a week.",
  ],
  [
    "What does a tracker score mean?",
    "A tracker compares your entry with the target you chose. For a 40 minute goal, 30 minutes gives you a score of 75%. Notes stay separate from scored values.",
  ],
  [
    "Is a study session the same as mastery?",
    "A study session records your practice. Applied IQ evaluates a specific objective using the work you did on a new problem. You can inspect and review that evidence.",
  ],
  [
    "Who can see my reports?",
    "Your workspace requires sign-in. The examples on this website are fictional. You choose whether each connected assistant can read or change your data.",
  ],
  [
    "How do I connect my assistant?",
    "Open Agent connections, choose permissions and create a token. Add the Reports MCP address and the token to your client. You can revoke access at any time.",
  ],
].map(([question, answer]) => ({ question, answer }));

export const groups = [
  [
    "Reports",
    ["Today", "/today"],
    ["Daily report", "/reports/daily"],
    ["Weekly report", "/reports/weekly"],
    ["Calendar", "/calendar"],
  ],
  [
    "Progress",
    ["Trackers", "/trackers"],
    ["Study log", "/reports/education"],
    ["Applied IQ", "/learn"],
    ["How it works", "/#how-it-works"],
  ],
  [
    "Account",
    ["Sign in", "/sign-in"],
    ["Settings", "/settings"],
    ["Agent connections", "/agents"],
    ["Questions", "/#faq"],
    ["Back to top", "/#top"],
  ],
].map(([title, ...links]) => ({
  title,
  links: links.map(([label, href]) => ({ label, href })),
}));

export const menu = {
  product: {
    feature: {
      label: "Applied IQ",
      title: "A week of French",
      body: "See what changes after a new conversation.",
      href: "/#product",
    },
    links: [
      [
        "Daily report",
        "Reflect on your day and plan tomorrow.",
        "/reports/daily",
      ],
      ["Trackers", "Choose a goal and record your progress.", "/trackers"],
      ["Applied IQ", "Map and test what you know.", "/learn"],
      ["Agent connections", "Manage access to your workspace.", "/agents"],
    ],
  },
  how: {
    feature: {
      label: "How it works",
      title: "From practice to proof",
      body: "Follow one week of learning.",
      href: "/#how-it-works",
    },
    links: [
      ["A typical day", "See how entries fit together.", "/#how-it-works"],
      ["Weekly review", "Try grouping report entries.", "/#control"],
      ["Learning evidence", "Read the result of an assessment.", "/#proof"],
      ["Questions", "Sign-in, progress and access.", "/#faq"],
    ],
  },
};

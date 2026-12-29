// Reports copy for the owner's Poggle theme. Keep all article and example data public and fictional.
export const hero = ["Keep a daily report.", "See what changes."];
export const lead = [
  "Keep a streak, build a study map and test",
  "what you can do without your notes.",
];
export const story =
  "You practiced French for 90 minutes this week. Can you give a stranger directions without looking at your notes?";
export const steps = [
  ["Save a detail", "Which turn was hard to explain?"],
  ["Track the time", "Three half-hour sessions add up to your weekly goal."],
  ["Try a new route", "Can you get someone from the market to the station?"],
].map(([title, body]) => ({ title, body }));

export const examples = [
  {
    title: "Daily report",
    body: "I got stuck on the word for intersection.",
    proof:
      "I remembered how to say “turn left.” Tomorrow I’ll practice describing the next intersection.",
  },
  {
    title: "Practice goal",
    body: "90 of 90 minutes this week.",
    proof:
      "I practiced for 30 minutes on Monday, Wednesday and Friday. Now I want to see what I can recall.",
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
    "Remember the hard part",
    "Write what you tried and where you hesitated. Add a question to answer the next time you practice.",
  ],
  [
    "Progress trackers",
    "Watch a habit take shape",
    "Choose a target in minutes, pages or repetitions. Compare weeks, follow your streak and see which milestones you’ve reached.",
  ],
  [
    "Calendar",
    "Go back to a turning point",
    "Pick a date to read the report, notes and practice you saved that day. Open the weekly review for the bigger picture.",
  ],
  [
    "Applied IQ",
    "Build a map of what you know",
    "Connect ideas across subjects. Work through a case, compare your reasoning and return to it when a review is due.",
  ],
].map(([label, title, body]) => ({ label, title, body }));

export const connections = [
  ["Claude Code", "Draft a daily report from a conversation about your work."],
  ["Codex", "Compare two weeks of practice and pick one thing to change."],
  ["Cursor", "Save what you learned while it’s still fresh."],
  ["Report history", "Check the current report before updating it."],
  [
    "MCP",
    "Use one connection for the parts of Reports you choose to share.",
  ],
  [
    "Streamable HTTP",
    "Connect directly from clients that accept a URL and a bearer token.",
  ],
  ["Local client", "Use the Reports stdio bridge with a desktop assistant."],
  [
    "Access controls",
    "Revoke one assistant’s access while keeping your other connections.",
  ],
].map(([name, body]) => ({ name, body }));

export const checks = [
  [
    "Alone",
    "You gave directions for a new route without a hint.",
    "Try a different route next week to see what you remember.",
  ],
  [
    "Not yet",
    "You reached 90 minutes. You haven’t tried a new route yet.",
    "Ask a friend to choose a destination.",
  ],
  [
    "With help",
    "You needed a reminder at the second turn.",
    "Practice left and right, then try again without a hint.",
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
    blurb: "Choose which questions to answer each day.",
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
    blurb: "Log a little each day and compare weeks as you go.",
    features: [
      "Personal targets",
      "Daily values",
      "Weekly trends",
      "Entry history",
    ],
    cta: "Open trackers",
    href: "/trackers",
  },
  {
    name: "Applied IQ",
    monthly: "Study",
    annual: "Reflect",
    blurb: "Follow a subject from first principles to unfamiliar problems.",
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
    "Write one thing you did today and one thing you’ll try tomorrow. Add a tracker for something measurable, like minutes of practice.",
  ],
  [
    "How do I find my existing reports?",
    "Sign in with the email and password you used for Reports. Pick a date in Calendar to open that day’s report.",
  ],
  [
    "What does a tracker score mean?",
    "If your goal is 40 minutes and you log 30, you’ve reached 75% of your target. Notes add context without changing the score.",
  ],
  [
    "How do I know whether I’m learning?",
    "Your study log shows time spent. In Applied IQ, answer a question from memory and score your reasoning. Return at least seven days after passing to try a new case and review the evidence.",
  ],
  [
    "What keeps my streak going?",
    "Save a daily report, log a tracker entry, record study time, finish a practice or save an assessment. Each active day extends your streak. Progress shows the days you’ve logged and the badges you’ve earned.",
  ],
  [
    "Who can see my reports?",
    "Your reports require sign-in. You decide what each connected assistant can read or change. The examples on this website are fictional.",
  ],
  [
    "How do I connect my assistant?",
    "In Agent connections, name the assistant, choose its permissions and create a token. Copy it into your MCP client with the server URL. You can revoke access at any time.",
  ],
].map(([question, answer]) => ({ question, answer }));

export const groups = [
  [
    "Reports",
    ["Today", "/today"],
    ["Daily report", "/reports/daily"],
    ["Weekly review", "/reports/weekly"],
    ["Calendar", "/calendar"],
  ],
  [
    "Progress",
    ["Trackers", "/trackers"],
    ["Study log", "/reports/education"],
    ["Applied IQ", "/learn"],
    ["Streaks and badges", "/progress"],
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
      body: "Test yourself on a route you’ve never practiced.",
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
      title: "From minutes to mastery",
      body: "See what your time log can tell you and what to try next.",
      href: "/#how-it-works",
    },
    links: [
      ["A typical day", "See how entries fit together.", "/#how-it-works"],
      ["Weekly review", "Try sorting the week’s entries.", "/#control"],
      ["Learning evidence", "Compare three practice outcomes.", "/#proof"],
      ["Questions", "Sign-in, progress and access.", "/#faq"],
    ],
  },
};

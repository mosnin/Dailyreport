import {
  CalendarDays, CalendarRange, Target, CircleCheck, BookOpen, Lightbulb, PenLine, NotebookPen, Plug,
  type AppIcon, Home, LayoutGrid, ChartNoAxesCombined, LineChart, Leaf, Telescope, HeartPulse,
  Network, Library, FileText, ShieldCheck, Folder, Wallet, Users, Puzzle, Mountain,
  Sunrise, Book, Heart, Search, SlidersHorizontal, GlobeBook, EditBook, Task, Settings2,
  Compare, Medal, Brain, Hand, Flag, Message, CheckBook,
} from "@/components/icons";

export type NavItem = { href: string; label: string; icon: AppIcon; keywords?: string };
export type NavSection = { label: string; items: NavItem[]; collapsible?: boolean };

const progress = { href: "/progress", label: "Progress", icon: Medal, keywords: "badges achievements streak activity levels xp" };

export const NAV: NavSection[] = [
  {
    label: "Workspace",
    items: [
      { href: "/today", label: "Today", icon: Home, keywords: "home workspace" },
      { href: "/reports/daily", label: "Daily report", icon: NotebookPen, keywords: "journal reflect write" },
      { href: "/trackers", label: "Trackers", icon: LayoutGrid, keywords: "habits" },
      progress,
      { href: "/calendar", label: "Calendar", icon: CalendarDays, keywords: "archive history" },
      { href: "/reports/weekly", label: "Weekly review", icon: CalendarRange, keywords: "report" },
      { href: "/reports/education", label: "Study log", icon: BookOpen, keywords: "learning minutes education" },
    ],
  },
  {
    label: "Practice",
    items: [
      { href: "/log", label: "Log trackers", icon: PenLine },
      { href: "/goals", label: "Goals", icon: Target },
      { href: "/rituals", label: "Rituals", icon: CircleCheck },
      { href: "/projects", label: "Projects", icon: Folder },
    ],
  },
  {
    label: "Journal", collapsible: true,
    items: [
      { href: "/affirmations", label: "Affirmations", icon: Leaf },
      { href: "/dreams", label: "Visualization", icon: Telescope },
      { href: "/inspiration", label: "Inspiration", icon: Lightbulb },
      { href: "/growth", label: "Skills & fears", icon: Mountain },
      { href: "/problems", label: "Problems", icon: Puzzle },
      { href: "/giving", label: "Giving", icon: Hand },
      { href: "/people", label: "People", icon: Users },
    ],
  },
  {
    label: "Life areas", collapsible: true,
    items: [
      { href: "/health", label: "Health", icon: HeartPulse },
      { href: "/reports/health", label: "Health report", icon: Heart },
      { href: "/energy", label: "Energy", icon: Sunrise },
      { href: "/finances", label: "Finances", icon: Wallet },
      { href: "/reports/projects", label: "Project report", icon: Flag },
    ],
  },
  {
    label: "Analysis", collapsible: true,
    items: [
      { href: "/analytics", label: "Trends", icon: LineChart, keywords: "analytics" },
      { href: "/dashboard", label: "Life score", icon: ChartNoAxesCombined },
      { href: "/insights", label: "Insights", icon: Brain },
      { href: "/patterns", label: "Patterns", icon: Compare },
      { href: "/chat", label: "Ask Reports", icon: Message },
    ],
  },
];

export const LEARNING: NavSection[] = [
  {
    label: "Knowledge",
    items: [
      { href: "/learn#curricula", label: "Curricula", icon: Library, keywords: "library fields" },
      { href: "/learn#graph", label: "Knowledge graph", icon: Network, keywords: "orbit map" },
      { href: "/learn#pages", label: "Pages", icon: FileText, keywords: "outline reading" },
      { href: "/learn#table", label: "Table", icon: Task, keywords: "topics list" },
    ],
  },
  {
    label: "Review",
    items: [
      { href: "/learn#review", label: "Study queue", icon: CalendarDays, keywords: "spaced review practice recall scheduled due" },
      { href: "/learn#evidence", label: "Evidence", icon: ShieldCheck, keywords: "attempts sources" },
      { href: "/learn#analytics", label: "Mastery", icon: ChartNoAxesCombined, keywords: "learning analytics" },
      { href: "/reports/education", label: "Study log", icon: BookOpen },
      progress,
      { href: "/learn#agents", label: "Learning agents", icon: Plug, keywords: "mcp" },
    ],
  },
];

export const UTILITIES: NavItem[] = [
  { href: "/search", label: "Search", keywords:"reports study notes pages evidence", icon: Search },
  { href: "/agents", label: "Connections", icon: Plug, keywords: "mcp agent keys" },
  { href: "/customize", label: "Preferences", icon: SlidersHorizontal },
  { href: "/settings", label: "Settings", icon: Settings2, keywords: "account profile password" },
];

export const EXAMPLE: NavSection[] = [
  { label: "Example", items: [
    { href: "/explore/report#example-report", label: "Daily report", icon: EditBook },
    { href: "/explore/report#trackers", label: "Trackers", icon: LayoutGrid },
    { href: "/explore/report#builder", label: "Tracker builder", icon: SlidersHorizontal },
    { href: "/explore/report#example-rituals", label: "Rituals", icon: CircleCheck },
  ] },
];

export const BOTTOM_TABS: NavItem[] = [
  { href: "/today", label: "Today", icon: Home },
  { href: "/reports/daily", label: "Report", icon: NotebookPen },
  { href: "/trackers", label: "Trackers", icon: LayoutGrid },
  { href: "/learn", label: "Applied IQ", icon: GlobeBook },
];

export const LEARN_TABS: NavItem[] = [
  { href: "/learn#curricula", label: "Library", icon: Book },
  { href: "/learn#graph", label: "Graph", icon: Network },
  { href: "/learn#evidence", label: "Evidence", icon: CheckBook },
  { href: "/today", label: "Reports", icon: NotebookPen },
];

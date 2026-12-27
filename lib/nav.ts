import {
  LayoutDashboard,
  ListChecks,
  LineChart,
  LayoutGrid,
  Flame,
  Telescope,
  CalendarDays, Target, CircleCheck, Book,
  Lightbulb,
  PenLine,
  NotebookPen,
  Plug,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** status dot key - resolved against today's status */
  status?: "report" | "affirm";
};

export type NavSection = { label: string; items: NavItem[] };

export const NAV: NavSection[] = [
  {
    label: "Workspace",
    items: [
      { href: "/today", label: "Today", icon: ListChecks },
      { href: "/reports/daily", label: "Daily report", icon: NotebookPen, status: "report" },
      { href: "/log", label: "Log trackers", icon: PenLine },
      { href: "/trackers", label: "Trackers", icon: LayoutGrid },
      { href: "/dashboard", label: "Life score", icon: LayoutDashboard },
      { href: "/analytics", label: "Analytics", icon: LineChart },
      { href: "/agents", label: "Agent connections", icon: Plug },
    ],
  },
  {
    label: "Practice",
    items: [
      { href: "/calendar", label: "Calendar", icon: CalendarDays },
      { href: "/goals", label: "Goals", icon: Target },
      { href: "/rituals", label: "Rituals", icon: CircleCheck },
      { href: "/reports/education", label: "Study log", icon: Book },
      { href: "/affirmations", label: "Affirmations", icon: Flame, status: "affirm" },
      { href: "/dreams", label: "Visualize", icon: Telescope },
      { href: "/inspiration", label: "Inspiration", icon: Lightbulb },
    ],
  },
];

// Mobile bottom-bar primary tabs
export const BOTTOM_TABS: NavItem[] = [
  { href: "/today", label: "Today", icon: ListChecks },
  { href: "/reports/daily", label: "Report", icon: NotebookPen, status: "report" },
  { href: "/trackers", label: "Trackers", icon: LayoutGrid },
  { href: "/dashboard", label: "Score", icon: LayoutDashboard },
];

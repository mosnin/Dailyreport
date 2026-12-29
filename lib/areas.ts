import {
  HeartPulse,
  Crosshair,
  Wallet,
  Brain,
  TrendingUp,
  Sunrise,
  type AppIcon,
} from "@/components/icons";

export type AreaKey = "health" | "goals" | "finance" | "emotional" | "progress" | "execution";

export type AreaMeta = {
  key: AreaKey;
  label: string;
  /** CSS color variable, e.g. "var(--health)" */
  color: string;
  /** Tailwind text color via arbitrary value */
  icon: AppIcon;
  blurb: string;
  href: string;
};

export const AREAS: Record<AreaKey, AreaMeta> = {
  execution: {
    key: "execution",
    label: "Execution",
    color: "var(--execution)",
    icon: Sunrise,
    blurb: "Reports, rituals and problems solved.",
    href: "/reports/daily",
  },
  health: {
    key: "health",
    label: "Health",
    color: "var(--health)",
    icon: HeartPulse,
    blurb: "Sleep, movement, nutrition and energy.",
    href: "/health",
  },
  goals: {
    key: "goals",
    label: "Goals",
    color: "var(--goals)",
    icon: Crosshair,
    blurb: "Weekly, quarterly and yearly goals.",
    href: "/goals",
  },
  finance: {
    key: "finance",
    label: "Finance",
    color: "var(--finance)",
    icon: Wallet,
    blurb: "Savings, spending and financial stress.",
    href: "/finances",
  },
  emotional: {
    key: "emotional",
    label: "Emotional",
    color: "var(--emotional)",
    icon: Brain,
    blurb: "Mood, stress and recovery.",
    href: "/affirmations",
  },
  progress: {
    key: "progress",
    label: "Progress",
    color: "var(--progress)",
    icon: TrendingUp,
    blurb: "Projects, study and challenges.",
    href: "/projects",
  },
};

export const AREA_ORDER: AreaKey[] = ["execution", "health", "goals", "finance", "emotional", "progress"];

import type { HitType } from "@/lib/find";
import {
  BookOpenText,
  CalendarRange,
  CheckBook,
  LayoutGrid,
  Note,
  NotebookPen,
  type AppIcon,
} from "@/components/icons";

export const kindLabel: Record<HitType, string> = {
  daily: "Daily report",
  weekly: "Weekly review",
  page: "Page",
  evidence: "Evidence",
  note: "Study note",
  tracker: "Tracker",
};
export const kindIcon: Record<HitType, AppIcon> = {
  daily: NotebookPen,
  weekly: CalendarRange,
  page: BookOpenText,
  evidence: CheckBook,
  note: Note,
  tracker: LayoutGrid,
};

"use client";

import { Pressable } from "@/components/ui/button";
import { useEffect, useState } from "react";

// New entries survive a browser restart. Once a report is on the server,
// keep unfinished changes only in the current tab and ask before restoring.
export function clearDraft(key: string, submitted: unknown) {
  // Another editor may already have changed this date while the request
  // was in flight. Only remove the version acknowledged by the server.
  const serialized = JSON.stringify(submitted);
  try {
    if (localStorage.getItem(key) === serialized) localStorage.removeItem(key);
  } catch {}
  try {
    if (sessionStorage.getItem(key) === serialized) sessionStorage.removeItem(key);
  } catch {}
}
function readDraft(key: string, editing: boolean) {
  try {
    const raw = (editing ? sessionStorage : localStorage).getItem(key);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
  } catch {}
}

// Nested answers can come back with different object key order. Preserve
// array order, blanks, unknown fields, and every character the writer typed.
function sameAnswers(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const fields = Object.entries(a);
  return fields.length === Object.keys(b).length && fields.every(([name, value]) =>
    Object.hasOwn(b, name) && sameAnswers(value, (b as Record<string, unknown>)[name])
  );
}

export function useReportDraft<T>(
  key: string | undefined,
  initial: Record<string, unknown> | undefined,
  hydrate: (data: Record<string, unknown>) => T,
  empty: () => T,
  onDirty?: () => void,
) {
  const [data, setData] = useState<T>(() => {
    if (initial) return hydrate(initial);
    const local = key && readDraft(key, false);
    return local ? hydrate(local) : empty();
  });
  const [copies] = useState(() => {
    if (!key || !initial) return null;
    // Navigation can interrupt a reply after the server committed a save.
    // Only retire the exact copy we opened. Another tab can still be typing.
    const acknowledged: Record<string, unknown>[] = [];
    let edit: Record<string, unknown> | null = null;
    for (const candidate of [readDraft(key, true), readDraft(key, false)]) {
      if (!candidate) continue;
      if (sameAnswers(candidate, data)) acknowledged.push(candidate);
      else edit ??= candidate;
    }
    return { key, acknowledged, edit };
  });
  const [recovery, setRecovery] = useState(copies?.edit ?? null);
  useEffect(() => {
    if (copies) for (const saved of copies.acknowledged) clearDraft(copies.key, saved);
  }, [copies]);
  const [storageError, warn] = useState(false);
  function update(next: T) {
    setData(next);
    onDirty?.();
    if (!key) return;
    try {
      (initial ? sessionStorage : localStorage).setItem(key, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  const prompt =
    recovery && key && initial ? (
      <section className="saveReceipt" aria-label="Unsaved edits">
        <p>
          You have unsaved edits in this browser. Restore them to review your draft, or discard them to open the saved version.
        </p>
        <div className="flex gap-4 flex-wrap mt-3">
          <Pressable
            type="button"
            className="q-action"
            onClick={() => {
              // Move an interrupted new report to this tab once a server
              // copy exists. A different tab's newer draft must survive.
              const restored = hydrate(recovery);
              update(restored);
              try {
                if (
                  sessionStorage.getItem(key) === JSON.stringify(restored) &&
                  localStorage.getItem(key) === JSON.stringify(recovery)
                )
                  localStorage.removeItem(key);
              } catch {}
              setRecovery(null);
            }}
          >
            Restore edits
          </Pressable>
          <Pressable
            type="button"
            className="q-link"
            onClick={() => {
              clearDraft(key, recovery);
              setData(hydrate(initial));
              setRecovery(null);
            }}
          >
            Discard edits
          </Pressable>
        </div>
      </section>
    ) : null;
  return { data, update, prompt, storageError };
}

const answerLabels: Record<string, string> = {
  dayActivity: "Today",
  weekActivity: "This week",
  tomorrowPlan: "Tomorrow",
  nextWeekPlan: "Next week",
  peopleMetToday: "People",
  peopleMetThisWeek: "People",
  dailyGoals: "Goals",
  weeklyGoals: "Goals",
  emotionalDrain: "Energy",
  problemsToSolve: "Open problems",
  problemsSolvedToday: "Solutions",
  problemsSolvedThisWeek: "Solutions",
  didAffirmations: "Affirmations",
  additionalQuestions: "Personal questions",
};

function answerText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map(answerText).filter(Boolean).join("\n");
  if (!value || typeof value !== "object") return "";
  const detail = value as Record<string, unknown>;
  const linked =
    typeof detail.goalRelated === "boolean" ? "Goal connection · " + answerText(detail.goalRelated) : "";
  return [detail.name, detail.title, detail.answer, detail.solutions, detail.notes, linked]
    .filter((x) => typeof x === "string" && x.trim())
    .join(" · ");
}

export function SavedAnswers({ answers }: { answers?: Record<string, unknown> }) {
  return (
    <dl className="my-4 space-y-3">
      {Object.entries(answerLabels).map(([key, label]) => {
        const text = answerText(answers?.[key]);
        return text ? (
          <div key={key}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="whitespace-pre-wrap break-words">{text}</dd>
          </div>
        ) : null;
      })}
    </dl>
  );
}

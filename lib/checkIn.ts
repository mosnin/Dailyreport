// A tracker can be open in Today, its detail page and an MCP client at the
// same time. Compare just the fields the writer actually touched. A newer
// note, for example, must not prevent another tab from adding minutes.
type Answer = string | number | boolean;
type Answers = Record<string, Answer>;
export type CheckIn = {
  date: string;
  trackerUpdatedAt: number;
  values: Record<string, Answer | null>;
};
export type CheckInDraft = { base: CheckIn; edits: Answers };

export function changeAnswer(
  draft: CheckInDraft | undefined,
  live: CheckIn,
  key: string,
  answer: Answer,
): CheckInDraft {
  const base: CheckIn = draft?.base ?? { date: live.date, trackerUpdatedAt: live.trackerUpdatedAt, values: {} };
  const values = Object.hasOwn(base.values, key)
    ? base.values
    : { ...base.values, [key]: live.values[key] ?? null };
  return { base: { ...base, values }, edits: { ...draft?.edits, [key]: answer } };
}

export function changedAnswers(base: CheckIn, live: CheckIn, edits: Record<string, unknown>) {
  const changedTracker = base.date !== live.date || base.trackerUpdatedAt !== live.trackerUpdatedAt;
  return Object.keys(edits).filter((key) => {
    if (changedTracker) return true;
    const current = live.values[key] ?? null;
    return current !== base.values[key] && current !== edits[key];
  });
}

// Resolve conflicts without dropping the rest of a partially completed form.
export function reconcile(draft: CheckInDraft, live: CheckIn, keepMine: boolean) {
  const changed = new Set(changedAnswers(draft.base, live, draft.edits));
  let result: CheckInDraft | undefined;
  for (const [key, value] of Object.entries(draft.edits)) {
    if (keepMine || !changed.has(key)) result = changeAnswer(result, live, key, value);
  }
  return result;
}

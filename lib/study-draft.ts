// A tab can recover interrupted work without writing it to the permanent
// knowledge record. Scope every item by account, page and source revision.
const prefix = "reports:study:v1:";
const life = 86400000;
export type StudyDraft = Record<string, string>;

export function studyKey(owner: string | undefined, page: string, kind: string, revision?: string | number) {
  return owner ? prefix + JSON.stringify([owner, page, kind, revision ?? null]) : "";
}
export function forgetStudy(key: string) {
  try {
    if (key) sessionStorage.removeItem(key);
  } catch {}
}
export function clearStudyDrafts() {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(prefix)) sessionStorage.removeItem(key);
    }
  } catch {}
}
export function readStudy(key: string): StudyDraft | null {
  if (!key) return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const { at, fields } = JSON.parse(raw);
    if (
      Number.isFinite(at) &&
      Date.now() - at < life &&
      fields &&
      typeof fields === "object" &&
      !Array.isArray(fields) &&
      Object.values(fields).every((v) => typeof v === "string")
    )
      return fields;
    forgetStudy(key);
  } catch {
    forgetStudy(key);
  }
  return null;
}
export function saveStudy(key: string, fields: StudyDraft) {
  if (!key) return false;
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), fields }));
    return true;
  } catch {
    return false;
  }
}

// Attach the identity and date at the first submission, not when the user
// opens the form. A second attempt after midnight still refers to that entry.
export function reserveStudy(draft: StudyDraft, today: string) {
  return {
    ...draft,
    saveId: draft.saveId || crypto.randomUUID(),
    saveDate: draft.saveDate || today,
  };
}

// A response may arrive after leaving a page and reopening its draft.
// Only retire the exact text the user submitted.
export function finishStudy(key: string, submitted: StudyDraft) {
  const saved = readStudy(key);
  if (
    saved &&
    Object.keys(saved).length === Object.keys(submitted).length &&
    Object.entries(submitted).every(([field, value]) => saved[field] === value)
  ) {
    forgetStudy(key);
  }
}

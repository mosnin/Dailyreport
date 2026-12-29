"use client";

import { Pressable } from "@/components/ui/button";
import { useState } from "react";

// New entries survive a browser restart. Once a report is on the server,
// keep unfinished changes only in the current tab and ask before restoring.
export function clearDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
  try {
    sessionStorage.removeItem(key);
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
  const [recovery, setRecovery] = useState<T | null>(() => {
    if (!key || !initial) return null;
    // A new draft may already exist when a different client saves this date.
    const edit = readDraft(key, true) ?? readDraft(key, false);
    return edit ? hydrate(edit) : null;
  });
  const [storageError, warn] = useState(false);
  function update(next: T) {
    setData(next);
    onDirty?.();
    if (!key) return;
    try {
      (initial ? sessionStorage : localStorage).setItem(key, JSON.stringify(next));
    } catch {
      warn(true);
    }
  }
  const prompt =
    recovery && key && initial ? (
      <section className="saveReceipt" aria-label="Unsaved edits">
        <p>
          This tab has unsaved edits. Restore them to review before saving, or keep the version on your
          account.
        </p>
        <div className="flex gap-4 flex-wrap mt-3">
          <Pressable
            type="button"
            className="q-action"
            onClick={() => {
              update(recovery);
              setRecovery(null);
            }}
          >
            Restore edits
          </Pressable>
          <Pressable
            type="button"
            className="q-link"
            onClick={() => {
              clearDraft(key);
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

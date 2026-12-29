"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import { Input } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { useState } from "react";
import { useAction, useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { trackerColor, weightLabel, fieldMeaning, type TrackerDraft } from "@/lib/trackers";
import { TRACKER_TEMPLATES } from "@/lib/trackerTemplates";
import { TrackerMark } from "@/components/trackers/TrackerMark";
import { toast } from "@/components/ui/notifications";
import { motion } from "motion/react";
import { useMotionOff } from "@/hooks/useInterfaceMotion";
import { appear } from "@/lib/motion";

import { TrackerEditor } from "./TrackerEditor";
import { blankTracker, normalizeDraft, validationIssue } from "@/lib/trackerDesign";

export function TrackerCreator({
  userId,
  mode = "create",
  trackerId,
  initial,
  updatedAt,
  showTemplates = true,
  onSaved,
}: {
  userId: Id<"users">;
  mode?: "create" | "edit";
  trackerId?: Id<"trackers">;
  initial?: TrackerDraft;
  updatedAt?: number;
  showTemplates?: boolean;
  onSaved?: (id?: string) => void;
}) {
  const design = useAction(api.trackerAI.design);
  const create = useMutation(api.trackers.create);
  const update = useMutation(api.trackers.update);

  const still = useMotionOff();
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [draft, setDraft] = useState<TrackerDraft | null>(initial ?? null);

  const [baseline] = useState(updatedAt);
  const [manual, edit] = useState(false);
  const stale = mode === "edit" && updatedAt !== baseline;
  const issue = draft ? validationIssue(draft, initial) : "";
  const preview = draft ? normalizeDraft(draft) : null;

  async function send(text: string) {
    if (!text.trim() || loading || saving) return;
    setLoading(true);
    try {
      const res = await design({ userId, message: text, current: draft ?? undefined });
      setReply(res.reply);
      if (res.tracker) {
        const suggestion = res.tracker;
        if (initial) {
          // Keep fields with history if a proposed change removes or retypes them.
          const prior = new Map(initial.fields.map((f) => [f.key, f]));
          suggestion.fields = suggestion.fields.map((f) => {
            const old = prior.get(f.key);
            return old && old.type !== f.type ? old : f;
          });
          for (const old of initial.fields)
            if (!suggestion.fields.some((f) => f.key === old.key)) suggestion.fields.push(old);
        }
        setDraft(suggestion);
        if (validationIssue(suggestion, initial)) edit(true);
      }
      setMessage("");
    } catch {
      toast.error("We couldn’t draft a tracker. Try again or edit the fields yourself.");
    } finally {
      setLoading(false);
    }
  }

  async function save() {
    if (!draft || saving || loading || !preview || stale) return;
    if (issue) {
      edit(true);
      toast.error(issue);
      return;
    }
    setSaving(true);
    try {
      if (mode === "edit" && trackerId) {
        await update({
          trackerId,
          expectedUpdatedAt: baseline,
          name: preview.name,
          color: preview.color,
          description: preview.description,
          cadence: preview.cadence,
          fields: preview.fields,
        });
        toast.success("Tracker updated.");
        onSaved?.(trackerId);
      } else {
        const id = await create({
          userId,
          name: preview.name,
          color: preview.color,
          description: preview.description,
          cadence: preview.cadence,
          fields: preview.fields,
        });
        toast.success(`${draft.name} created`);
        onSaved?.(id as unknown as string);
        setDraft(null);
        edit(false);
        setReply(null);
      }
    } catch {
      toast.error("We couldn’t confirm the save. Check Trackers before trying again.");
    } finally {
      setSaving(false);
    }
  }

  const accent = draft ? trackerColor(draft.color) : "var(--primary)";

  return (
    <div>
      {!draft && (
        <div className="flex gap-2 items-center flex-wrap mb-4">
          <Pressable
            type="button"
            className="q-layout min-h-11"
            disabled={loading}
            onClick={() => {
              setDraft(blankTracker());
              setReply(null);
              edit(true);
            }}
          >
            Build manually
          </Pressable>
        </div>
      )}
      {/* Templates */}
      {showTemplates && mode === "create" && !draft && (
        <div className="mb-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Start from a template
          </p>
          <div className="flex flex-wrap gap-2">
            {TRACKER_TEMPLATES.map((t) => (
              <Pressable
                disabled={loading}
                key={t.name}
                onClick={() => {
                  setDraft(t);
                  setReply(null);
                }}
                className="rounded-xl border border-border px-3.5 min-h-11 text-sm font-medium hover:bg-white/5"
              >
                {t.name}
              </Pressable>
            ))}
          </div>
        </div>
      )}

      <details className="rq-tracker-assistant">
        <DisclosureTitle>Design with AI</DisclosureTitle>
        <p className="text-sm text-muted-foreground my-3">
          {draft ? "OpenAI receives your instructions and this design. Review the changes before saving." : "OpenAI uses your instructions to draft a tracker. You can edit it before saving."}
        </p>
        <div className="flex gap-2">
          <Input
            value={message}
            disabled={loading || saving}
            aria-label={draft ? "Ask AI to revise this tracker" : "Describe a tracker for AI"}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send(message)}
            placeholder={draft ? "Add a weekly reading goal" : "Track reading time and recall"}
            className="min-w-0 flex-1 min-h-11 rounded-xl border border-border bg-background px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <Pressable
            onClick={() => send(message)}
            disabled={loading || saving || !message.trim()}
            className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {loading ? "Drafting…" : draft ? "Suggest changes" : "Draft with AI"}
          </Pressable>
        </div>
      </details>
      {reply && <p role="status" className="mt-3 text-sm text-foreground/90">{reply}</p>}

      {stale && (
        <p role="alert" className="rq-conflict mt-3">
          This tracker changed elsewhere. Copy any changes you want to keep, then reopen the editor.
        </p>
      )}
      {draft && preview && (
        <motion.div
          {...appear(still)}
          className="mt-4 rounded-2xl border border-border bg-background/40 p-4"
        >
          <div className="mb-4 flex items-center gap-3">
            <TrackerMark name={draft.name} color={draft.color} size={44} />
            <div className="flex-1 min-w-0">
              <p className="truncate text-base font-semibold">{draft.name || "New tracker"}</p>
              <p className="text-xs text-muted-foreground capitalize">
                {draft.cadence} · {draft.fields.length} {draft.fields.length === 1 ? "field" : "fields"}
              </p>
            </div>
            <Pressable type="button" className="q-link min-h-11" onClick={() => edit(!manual)}>
              {manual ? "Summary" : "Edit fields"}
            </Pressable>
          </div>
          {manual ? (
            <fieldset disabled={loading || saving} className="mb-4 min-w-0">
              <TrackerEditor draft={draft} original={initial} change={setDraft} />
            </fieldset>
          ) : (
            <>
              {draft.description && <p className="mb-3 text-sm text-muted-foreground">{draft.description}</p>}

              <div className="space-y-2 mb-4">
                {preview.fields.map((f, i) => {
                  const scored = (f.weight ?? 0) > 0 && f.type !== "text";
                  return (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/50 bg-background/40 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{f.label}</p>
                        <p className="text-xs text-muted-foreground">{fieldMeaning(f)}</p>
                      </div>
                      <span
                        className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                        style={
                          scored
                            ? { color: accent, background: `color-mix(in oklch, ${accent} 14%, transparent)` }
                            : {
                                color: "var(--muted-foreground)",
                                background: "color-mix(in oklch, var(--muted-foreground) 12%, transparent)",
                              }
                        }
                      >
                        {weightLabel(f.weight)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {issue && (
                <p role="status" className="text-neutral-200 mb-4 text-sm">
                  {issue}
                </p>
              )}
            </>
          )}

          <div className="flex gap-2 flex-wrap">
            <Pressable
              onClick={save}
              disabled={stale || saving || loading || !!issue}
              className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {saving ? "Saving…" : mode === "edit" ? "Save changes" : "Create tracker"}
            </Pressable>
            <Pressable
              disabled={saving || loading}
              onClick={() => {
                if (mode === "edit") {
                  onSaved?.();
                } else {
                  edit(false);
                  setDraft(null);
                  setReply(null);
                }
              }}
              className="rounded-full border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              {mode === "edit" ? "Cancel" : "Discard draft"}
            </Pressable>
          </div>
        </motion.div>
      )}
    </div>
  );
}

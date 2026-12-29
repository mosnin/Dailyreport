"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import { Input, Picker } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { useState } from "react";
import {
  TRACKER_COLORS,
  TRACKER_TONES,
  trackerColor,
  scoreField,
  type TrackerDraft,
  type TrackerField,
} from "@/lib/trackers";
import { newField, nextKey, normalizeDraft, validationIssue } from "@/lib/trackerDesign";
import { TrackerLogForm } from "./TrackerLogForm";

const num = (value: string) => (value.trim() === "" ? undefined : Number(value));
const types = {
  number: "Number",
  duration: "Duration",
  scale: "Rating scale",
  boolean: "Yes or no",
  text: "Text note",
};
function TryScore({ draft }: { draft: TrackerDraft }) {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const parts = draft.fields.flatMap((f) => {
    const result = scoreField(f, values[f.key]);
    return result === null ? [] : [{ result, weight: f.weight }];
  });
  const total = parts.reduce((sum, p) => sum + p.weight, 0);
  const score = total ? Math.round(parts.reduce((sum, p) => sum + p.weight * p.result, 0) / total) : null;
  return (
    <details className="try-tracker">
      <DisclosureTitle>Preview an entry</DisclosureTitle>
      <div className="q-between mb-4">
        <span className="text-sm text-muted-foreground">Preview only</span>
        <strong aria-live="polite" className="whitespace-nowrap">
          {score === null ? "No score" : score + "%"}
        </strong>
      </div>
      <TrackerLogForm
        fields={draft.fields}
        values={values}
        accent={trackerColor(draft.color)}
        onChange={(k, v) => setValues({ ...values, [k]: v })}
      />
      <Pressable type="button" className="q-link mt-4" onClick={() => setValues({})}>
        Clear test values
      </Pressable>
    </details>
  );
}

type Props = { draft: TrackerDraft; original?: TrackerDraft; change: (t: TrackerDraft) => void };
export function TrackerEditor({ draft, original, change }: Props) {
  const patch = (values: Partial<TrackerDraft>) => change({ ...draft, ...values });
  const edit = (i: number, f: TrackerField) =>
    patch({ fields: draft.fields.map((a, k) => (k === i ? f : a)) });
  const move = (i: number, offset: number) => {
    const fields = draft.fields.slice();
    fields.splice(i + offset, 0, ...fields.splice(i, 1));
    patch({ fields });
  };
  const normalized = normalizeDraft(draft);
  const issue = validationIssue(draft, original);
  const previewKey = draft.fields.map((f) => f.key + "/" + f.type).join("|");
  return (
    <div className="tracker-edit">
      <div className="tracker-edit-grid">
        <label>
          Tracker name
          <Input
            placeholder="e.g. Research"
            value={draft.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        <label>
          Frequency
          <Picker
            value={draft.cadence}
            onChange={(e) => patch({ cadence: e.target.value as TrackerDraft["cadence"] })}
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </Picker>
        </label>
        <label>
          Tone
          <Picker
            className="capitalize"
            style={{ color: trackerColor(draft.color) }}
            value={draft.color}
            onChange={(e) => patch({ color: e.target.value })}
          >
            {Object.keys(TRACKER_COLORS).map((c) => (
              <option key={c} value={c}>
                {TRACKER_TONES[c]}
              </option>
            ))}
          </Picker>
        </label>
      </div>
      <label>
        Description
        <Input
          value={draft.description ?? ""}
          placeholder="What counts toward this tracker?"
          onChange={(e) => patch({ description: e.target.value })}
        />
      </label>
      <p className="mt-3 text-xs text-muted-foreground">
        Weights are relative. A weight of 20 counts twice as much as 10. Set a weight to zero to keep the
        entry without scoring it.
      </p>
      {original && (
        <p className="mt-2 text-xs text-muted-foreground">
          Saved field types stay fixed so earlier entries remain readable. Scoring changes apply to future
          entries.
        </p>
      )}
      {draft.fields.map((f, i) => {
        const saved = original?.fields.some((item) => item.key === f.key);
        const update = (data: Partial<TrackerField>) => edit(i, { ...f, ...data });
        const numeric = f.type === "number" || f.type === "duration";
        const scored = f.weight > 0 && f.type !== "text";
        return (
          <fieldset key={f.key}>
            <legend>Field {i + 1}</legend>
            <div className="tracker-edit-grid">
              <label>
                Label
                <Input
                  value={f.label}
                  placeholder="e.g. Pages reviewed"
                  onChange={(e) => update({ label: e.target.value })}
                />
              </label>
              <label>
                Type
                <Picker
                  disabled={saved}
                  value={f.type}
                  onChange={(e) => edit(i, newField(f.key, e.target.value as TrackerField["type"], f.label))}
                >
                  {Object.entries(types).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </Picker>
              </label>
              {numeric && (
                <label>
                  Unit
                  <Input
                    placeholder="e.g. minutes"
                    value={f.unit ?? ""}
                    onChange={(e) => update({ unit: e.target.value })}
                  />
                </label>
              )}
              {f.type !== "text" && (
                <label>
                  Weight
                  <Input
                    type="number"
                    step="any"
                    min={0}
                    value={Math.round(f.weight * 1e6) / 1e4}
                    onChange={(e) => update({ weight: Number(e.target.value) / 100 })}
                  />
                </label>
              )}
              {scored && (
                <label>
                  Scoring
                  <Picker
                    value={
                      f.type === "boolean"
                        ? f.direction === "lower"
                          ? "lower"
                          : "boolean"
                        : (f.direction ?? "higher")
                    }
                    onChange={(e) => update({ direction: e.target.value as TrackerField["direction"] })}
                  >
                    {f.type === "boolean" ? (
                      <>
                        <option value="boolean">Yes counts</option>
                        <option value="lower">No counts</option>
                      </>
                    ) : (
                      <>
                        <option value="higher">Higher is better</option>
                        <option value="lower">Lower is better</option>
                        {numeric && <option value="target">Exact target</option>}
                      </>
                    )}
                  </Picker>
                </label>
              )}
              {numeric && scored && (
                <label>
                  Target
                  <Input
                    type="number"
                    step="any"
                    min="0"
                    value={f.target ?? ""}
                    onChange={(e) => update({ target: num(e.target.value) })}
                  />
                </label>
              )}
              {(f.type === "scale" || (numeric && f.direction === "target" && scored)) && (
                <label>
                  Minimum
                  <Input
                    type="number"
                    step={f.type === "scale" ? 1 : "any"}
                    placeholder={f.type === "scale" ? "1" : "0"}
                    value={f.min ?? ""}
                    onChange={(e) => update({ min: num(e.target.value) })}
                  />
                </label>
              )}
              {(f.type === "scale" || (numeric && scored && f.direction !== "higher")) && (
                <label>
                  Maximum
                  <Input
                    type="number"
                    step={f.type === "scale" ? 1 : "any"}
                    placeholder={f.type === "scale" ? "10" : "Auto"}
                    value={f.max ?? ""}
                    onChange={(e) => update({ max: num(e.target.value) })}
                  />
                </label>
              )}
            </div>
            <div className="q-between mt-3 text-xs flex-wrap">
              <span className="text-muted-foreground">
                {scored ? Math.round(normalized.fields[i].weight * 100) + "% of a full entry" : "Note only"}
              </span>
              <div className="flex gap-2 rq-move-fields">
                <Pressable
                  type="button"
                  disabled={!i}
                  aria-label={"Move field " + (i + 1) + " up"}
                  onClick={() => move(i, -1)}
                >
                  Up
                </Pressable>
                <Pressable
                  type="button"
                  disabled={i === draft.fields.length - 1}
                  aria-label={"Move field " + (i + 1) + " down"}
                  onClick={() => move(i, 1)}
                >
                  Down
                </Pressable>
                {!saved && (
                  <Pressable
                    type="button"
                    onClick={() => patch({ fields: draft.fields.filter((_, k) => k !== i) })}
                  >
                    Remove
                  </Pressable>
                )}
              </div>
            </div>
          </fieldset>
        );
      })}
      <Pressable
        type="button"
        className="q-layout mt-3"
        onClick={() => patch({ fields: [...draft.fields, newField(nextKey(draft.fields))] })}
      >
        Add field
      </Pressable>
      {issue ? (
        <p role="status" className="text-sm mt-3 text-neutral-200">
          {issue}
        </p>
      ) : (
        <TryScore draft={normalized} key={previewKey} />
      )}
    </div>
  );
}

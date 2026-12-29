"use client";

import { reconcile, type CheckIn, type CheckInDraft } from "@/lib/checkIn";
import type { TrackerField } from "@/lib/trackers";
import { Button } from "@/components/ui/button";
import { formatDateLabel } from "@/lib/utils";

function display(value: string | number | boolean | null | undefined, unit?: string) {
  if (value == null || value === "") return "Blank";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return unit ? value + " " + unit : String(value);
}

export function CheckInReview({
  changed,
  draft,
  live,
  fields,
  onResolve,
}: {
  changed: string[];
  draft: CheckInDraft;
  live: CheckIn;
  fields: TrackerField[];
  onResolve: (result: CheckInDraft | undefined) => void;
}) {
  return (
    <div className="rq-check-review">
      <p role="alert" className="font-semibold">
        {draft.base.date !== live.date
          ? "The current entry is now " + formatDateLabel(live.date) + "."
          : draft.base.trackerUpdatedAt !== live.trackerUpdatedAt
            ? "The tracker settings changed."
            : "This entry changed elsewhere."}
      </p>
      <p>The saved values are below. Choose which to keep for these fields. Your other edits stay in the form.</p>
      <dl>
        {fields
          .filter((field) => changed.includes(field.key))
          .map((field) => (
            <div key={field.key}>
              <dt>{field.label}</dt>
              <dd>{display(live.values[field.key], field.unit)}</dd>
            </div>
          ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => onResolve(reconcile(draft, live, false))}>
          Use saved values
        </Button>
        <Button type="button" variant="secondary" onClick={() => onResolve(reconcile(draft, live, true))}>
          Keep my edits
        </Button>
      </div>
    </div>
  );
}

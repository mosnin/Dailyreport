"use client";

import { Input, Textarea } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TrackerField } from "@/lib/trackers";

/** Renders a log form dynamically from a tracker's field definitions. */
export function TrackerLogForm({
  fields,
  values,
  onChange,
  accent,
}: {
  fields: TrackerField[];
  values: Record<string, unknown>;
  onChange: (key: string, value: string | number | boolean) => void;
  accent: string;
}) {
  return (
    <div className="space-y-5">
      {fields.map((f) => (
        <div key={f.key} role="group" aria-label={f.label}>
          <div className="mb-1.5 flex items-center justify-between text-sm font-medium">
            <span>
              {f.label}
              {f.unit && <span className="ml-1 text-xs text-muted-foreground">({f.unit})</span>}
            </span>
            {f.weight > 0 && (
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">scored</span>
            )}
          </div>

          {f.type === "boolean" ? (
            <div className="flex gap-2">
              {[true, false].map((b) => {
                const on = values[f.key] === b;
                return (
                  <Pressable
                    key={String(b)}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChange(f.key, b)}
                    className={cn(
                      "flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition-colors",
                      on
                        ? "border-transparent text-primary-foreground"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                    style={on ? { background: accent } : undefined}
                  >
                    {b ? "Yes" : "No"}
                  </Pressable>
                );
              })}
            </div>
          ) : f.type === "scale" ? (
            <div className="rq-scale">
              {Array.from({ length: (f.max ?? 10) - (f.min ?? 1) + 1 }).map((_, i) => {
                const val = (f.min ?? 1) + i;
                const on = Number(values[f.key]) === val;
                return (
                  <Pressable
                    key={val}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChange(f.key, val)}
                    className={cn(
                      "h-11 w-11 rounded-lg border text-sm font-semibold transition-colors numeral",
                      on
                        ? "border-transparent text-primary-foreground"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                    style={on ? { background: accent } : undefined}
                  >
                    {val}
                  </Pressable>
                );
              })}
            </div>
          ) : f.type === "text" ? (
            <Textarea
              aria-label={f.label}
              rows={2}
              value={String(values[f.key] ?? "")}
              onChange={(e) => onChange(f.key, e.target.value)}
              placeholder="Add a note..."
              className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          ) : (
            <Input
              aria-label={f.label}
              type="number"
              step="any"
              min={f.type === "duration" ? 0 : undefined}
              inputMode="decimal"
              value={String(values[f.key] ?? "")}
              onChange={(e) => onChange(f.key, e.target.value === "" ? "" : Number(e.target.value))}
              placeholder={f.target != null ? `target ${f.target}` : "0"}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring numeral"
            />
          )}
        </div>
      ))}
    </div>
  );
}

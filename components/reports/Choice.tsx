"use client";

import { Pressable } from "@/components/ui/button";

export function Choice({
  value,
  choose,
  label,
}: {
  value: boolean | null;
  choose: (v: boolean | null) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="journal-choice">
      {[true, false].map((choice) => (
        <Pressable
          key={String(choice)}
          type="button"
          aria-pressed={value === choice}
          onClick={() => choose(value === choice ? null : choice)}
        >
          {choice ? "Yes" : "No"}
        </Pressable>
      ))}
    </div>
  );
}

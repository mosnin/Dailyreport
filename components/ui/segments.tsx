"use client";

import { useId } from "react";
import { Selection } from "./motion";
import { Toggle } from "@cloudflare/kumo/primitives/toggle";
import { ToggleGroup } from "@cloudflare/kumo/primitives/toggle-group";
import type { AppIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

export type Segment<T extends string> = { value: T; label: string; icon?: AppIcon };

export function Segments<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: readonly Segment<T>[];
  onChange: (next: T) => void;
  className?: string;
}) {
  const group = useId();
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      className={cn("rq-segments", className)}
      onValueChange={(next) => {
        if (next[0]) onChange(next[0] as T);
      }}
    >
      {options.map(({ value: key, label: name, icon: Icon }) => (
        <Toggle value={key} key={key} aria-label={name}>
          {key === value && <Selection group={group} />}
          {Icon && <Icon size={15} />}
          <span>{name}</span>
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

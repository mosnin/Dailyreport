import type { ComponentProps } from "react";
import { ChevronDown } from "@/components/icons";
import { cn } from "@/lib/utils";

/** Keep the browser's keyboard and expanded-state semantics. Use the same
 * icon for every disclosure, including Safari's default colored marker. */
export function DisclosureTitle({ className, children, ...props }: ComponentProps<"summary">) {
  return (
    <summary {...props} className={cn("rq-disclosure-title", className)}>
      {children}
      <ChevronDown className="rq-caret" size={16} aria-hidden />
    </summary>
  );
}

"use client";

import { SkeletonLine } from "@cloudflare/kumo/components/loader";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="skeleton" aria-hidden="true" className={cn("overflow-hidden rounded-md", className)} {...props}>
      <SkeletonLine minWidth={100} maxWidth={100} blockHeight="100%" />
    </div>
  );
}

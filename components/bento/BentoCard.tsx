"use client";

import { Surface } from "@cloudflare/kumo/components/surface";
import { Pressable } from "@/components/ui/button";
import Link from "next/link";
import { cn } from "@/lib/utils";
type BentoCardProps = {
  children: React.ReactNode;
  className?: string;
  tint?: string;
  href?: string;
  onClick?: () => void;
  interactive?: boolean;
  delay?: number;
};

// Grid-placement classes must sit on the grid item (the outer wrapper); all
// other classes (flex, padding, sizing, text) belong on the padded interior.
function partition(className?: string) {
  const grid: string[] = [];
  const rest: string[] = [];
  for (const c of (className ?? "").split(/\s+/).filter(Boolean)) {
    if (/(^|:)(col-span|row-span|col-start|col-end|row-start|row-end|order)-/.test(c)) grid.push(c);
    else rest.push(c);
  }
  return { grid: grid.join(" "), rest: rest.join(" ") };
}

export function BentoCard({ children, className, href, onClick, interactive }: BentoCardProps) {
  const isInteractive = interactive ?? (!!href || !!onClick);
  const { grid, rest } = partition(className);

  const inner = (
    <Surface className={cn("report-surface h-full w-full", isInteractive && "surface-link")}>
      <div className={cn("h-full w-full p-5", rest)}>{children}</div>
    </Surface>
  );

  const itemClass = cn("relative block h-full min-h-0 w-full", grid);

  if (href) {
    return (
      <Link prefetch={false} href={href} className={itemClass}>
        {inner}
      </Link>
    );
  }
  if (onClick) {
    return (
      <Pressable type="button" onClick={onClick} className={cn(itemClass, "text-left")}>
        {inner}
      </Pressable>
    );
  }
  return <div className={itemClass}>{inner}</div>;
}

export function BentoGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 auto-rows-[minmax(7rem,auto)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

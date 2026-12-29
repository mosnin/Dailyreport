"use client";

import { Button as KumoButton, type ButtonProps } from "@cloudflare/kumo/components/button";
import { cn } from "@/lib/utils";
export { Button as Pressable } from "@cloudflare/kumo/primitives/button";

export function Button({ className, variant = "primary", ...props }: ButtonProps) {
  return (
    <KumoButton {...props} variant={variant} data-rq-button={variant} className={cn("rq-button", variant === "primary" && "!text-black", className)} />
  );
}

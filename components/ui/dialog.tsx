"use client";

import { Dialog as KumoDialog, type DialogProps } from "@cloudflare/kumo/components/dialog";
import type { ComponentProps, ReactNode } from "react";
import { X } from "@/components/icons";
import { cn } from "@/lib/utils";

export const Dialog = KumoDialog.Root;
export const DialogDescription = KumoDialog.Description;
export const DialogTitle = KumoDialog.Title;
export const DialogClose = KumoDialog.Close;

export function DialogHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("grid gap-2", className)} {...props} />;
}

export function DialogContent({ children, showCloseButton = true, className, ...props }:
  DialogProps & { showCloseButton?: boolean }) {
  return (
    <KumoDialog {...props} className={cn("rq-dialog grid gap-4 p-5 sm:p-6", className)}>
      {children}
      {showCloseButton && (
        <KumoDialog.Close className="rq-close" aria-label="Close"><X /></KumoDialog.Close>
      )}
    </KumoDialog>
  );
}

export function ModalPanel({ children, title, close, className, container }: {
  children: ReactNode;
  title: string;
  close: () => void;
  className?: string;
  container?: HTMLElement | null;
}) {
  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className={className} showCloseButton={false} container={container ?? undefined}>
        <DialogTitle className="sr-only">{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useState, type ReactNode } from "react";
import { Button, Pressable } from "./button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "./dialog";

// The trigger supplies a specific consequence. Keep focus and the original
// state available until the server acknowledges the operation.
export function Confirm({
  title,
  detail,
  action,
  cancel = "Cancel",
  onConfirm,
  children,
  className,
  disabled,
  label,
}: {
  title: string;
  detail: string;
  action: string;
  cancel?: string;
  onConfirm: () => Promise<void> | void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  async function confirm() {
    if (pending) return;
    setPending(true);
    setFailed(false);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <Pressable
        type="button"
        aria-label={label}
        disabled={disabled}
        className={className}
        aria-haspopup="dialog"
        onClick={() => {
          setFailed(false);
          setOpen(true);
        }}
      >
        {children}
      </Pressable>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!pending) setOpen(value);
        }}
      >
        <DialogContent showCloseButton={false} className="max-w-sm">
          <DialogTitle className="text-lg font-medium">{title}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">{detail}</DialogDescription>
          {failed && (
            <p className="text-sm" role="alert">
              Couldn’t confirm that change. Check your connection and try again.
            </p>
          )}
          <div className="flex flex-wrap justify-end items-center gap-3 mt-2">
            <Button variant="secondary" disabled={pending} onClick={() => setOpen(false)}>
              {cancel}
            </Button>
            <Button onClick={confirm} disabled={pending}>
              {pending ? "Saving…" : action}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

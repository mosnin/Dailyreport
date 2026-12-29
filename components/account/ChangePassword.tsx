"use client";

import { DisclosureTitle } from "@/components/ui/disclosure";
import { Input, Form } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { toast } from "@/components/ui/notifications";
import { PasswordField } from "./PasswordField";

export function ChangePassword({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const result = await authClient.changePassword({
        currentPassword: String(fields.get("currentPassword")),
        newPassword: String(fields.get("newPassword")),
        revokeOtherSessions: true,
      });
      if (result.error) {
        setError(
          result.error.status === 429
            ? "Wait a minute and try again."
            : result.error.status === 400 || result.error.status === 401
              ? "Check your current password and use at least 8 characters for the new one."
              : "We couldn’t confirm the change. Try signing in again.",
        );
        return;
      }
      form.reset();
      form.closest("details")?.removeAttribute("open");
      toast.success("Password changed. All other sessions signed out.");
    } catch {
      setError("We couldn’t confirm the change. Check your connection and sign in again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="passwordSettings">
      <DisclosureTitle>Change password</DisclosureTitle>
      <Form method="post" onSubmit={save}>
        <Input
          type="hidden"
          name="username"
          value={email}
          autoComplete="username"
        />
        <PasswordField name="currentPassword" label="Current password" />
        <PasswordField name="newPassword" label="New password" create />
        <p className="mb-4 text-sm text-muted-foreground">Changing your password signs you out everywhere else.</p>
        {error && <p role="alert">{error}</p>}
        <Pressable type="submit" className="q-action" disabled={busy}>
          {busy ? "Saving…" : "Save password"}
        </Pressable>
      </Form>
    </details>
  );
}

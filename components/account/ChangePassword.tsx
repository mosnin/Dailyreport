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
            : "Couldn’t change your password. Check your current password and try again.",
        );
        return;
      }
      form.reset();
      form.closest("details")?.removeAttribute("open");
      toast.success("Password changed. Other devices signed out.");
    } catch {
      setError("Couldn’t reach Reports. Try again.");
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
        {error && <p role="alert">{error}</p>}
        <Pressable type="submit" className="q-action" disabled={busy}>
          {busy ? "Saving…" : "Save password"}
        </Pressable>
      </Form>
    </details>
  );
}

"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function PasswordField({
  label = "Password",
  name = "password",
  create = false,
}: {
  label?: string;
  name?: string;
  create?: boolean;
}) {
  const id = useId();
  const [visible, show] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="passwordField">
      <label htmlFor={id}>{label}</label>
      <div>
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          required
          minLength={create ? 8 : undefined}
          maxLength={256}
          placeholder={create ? "At least 8 characters" : undefined}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete={create ? "new-password" : "current-password"}
        />
        <button
          type="button"
          onClick={() => show(!visible)}
          aria-controls={id}
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
        >
          <Icon size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

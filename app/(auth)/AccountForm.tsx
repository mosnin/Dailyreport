"use client";

import { Input, Form } from "@/components/ui/fields";
import { Pressable } from "@/components/ui/button";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { authClient, signOut } from "@/lib/auth-client";
import { installed, signedIn } from "@/lib/app-launch";
import { PasswordField } from "@/components/account/PasswordField";

// A fragment on a protected curriculum link never reaches the server.
function listenForView(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}
function curriculumView() {
  const hash = window.location.hash;
  return /^#(table|pages|tree|mermaid|mastery|graph|curricula|analytics|evidence|review|agents)$/.test(
    hash,
  )
    ? hash
    : "";
}

type AccountFormProps = {
  signup: boolean;
  next: string;
  pending: boolean;
  method: "password" | "email" | "unavailable";
  codes: boolean;
};

export function AccountForm({
  signup,
  next,
  pending,
  method,
  codes,
}: AccountFormProps) {
  const view = useSyncExternalStore(listenForView, curriculumView, () => null);
  const target =
    /^\/learn(?:\?|$)/.test(next) && !next.includes("#")
      ? next + (view ?? "")
      : next;
  const [useCode, selectCode] = useState(false);
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [action, setAction] = useState<"send" | "submit" | null>(null);
  const busy = action !== null;
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState(0);
  const password = method === "password" && !useCode;
  useEffect(() => {
    if (!remaining) return;
    const timer = window.setTimeout(() => setRemaining(remaining - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);

  async function send() {
    if (busy || remaining) return;
    setAction("send");
    setError("");
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: "sign-in",
      });
      if (result.error) {
        setError(
          result.error.status === 429
            ? "Wait a minute and try again."
            : method === "password"
              ? "Use your password to sign in."
              : "We couldn’t send the code. Check your email address and try again.",
        );
        return;
      }
      setSent(true);
      setRemaining(30);
    } catch {
      setError("Couldn’t reach Reports. Try again.");
    } finally {
      setAction(null);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || view === null) return;
    const form = new FormData(event.currentTarget);
    if (!password && !sent) return send();
    const address = (sent ? email : String(form.get("email")))
      .trim()
      .toLowerCase();
    const display = signup && !sent ? String(form.get("name")).trim() : name;
    if (signup && !display.trim()) return setError("Enter your name.");
    const unavailable = signup
      ? "We couldn’t confirm your account. Try signing in before you register again."
      : "We couldn’t sign you in. Try again in a moment.";
    setAction("submit");
    setError("");
    try {
      const credentials = {
        email: address,
        password: String(form.get("password") ?? ""),
      };
      const result = password
        ? signup
          ? await authClient.signUp.email({ ...credentials, name: display })
          : await authClient.signIn.email(credentials)
        : await authClient.signIn.emailOtp({
            email: address,
            otp: String(form.get("code")),
            ...(display ? { name: display } : {}),
          });
      if (result.error || !result.data) {
        const status = result.error?.status;
        setError(
          status === 429
            ? "Too many attempts. Wait a minute and try again."
            : status === 409 || (status && status >= 500)
              ? unavailable
              : !password
                ? "That code is incorrect or expired. Check the latest email or request a new code."
                : signup
                  ? status === 422
                    ? "If you already have an account, sign in with this email."
                    : "Check your email address and use at least 8 characters for your password."
                  : "Incorrect email or password.",
        );
        setAction(null);
        return;
      }
      signedIn();
      window.location.replace(target);
    } catch {
      setError(unavailable);
      setAction(null);
    }
  }

  function submitLabel() {
    if (action === "send" && !sent) return "Sending code…";
    if (action === "submit") return sent ? "Checking code…" : signup ? "Creating account…" : "Signing in…";
    if (!password && !sent) return remaining ? "Send code in " + remaining + "s" : "Send code";
    return signup ? "Create account" : "Sign in";
  }

  if (pending)
    return (
      <section className="accountCard">
        <h1>We couldn’t open your account</h1>
        <Pressable
          className="accountContinue"
          onClick={async () => {
            if (await signOut()) window.location.replace(installed() ? "/sign-in" : "/");
          }}
        >
          Sign out
        </Pressable>
      </section>
    );
  if (method === "unavailable")
    return (
      <section className="accountCard">
        <h1>Sign-in is temporarily unavailable</h1>
        <Pressable
          className="accountContinue"
          onClick={() => window.location.reload()}
        >
          Try again
        </Pressable>
      </section>
    );

  return (
    <section className="accountCard">
      <h1>
        {sent ? "Check your email" : signup ? "Create your account" : "Sign in"}
      </h1>
      {sent && (
        <p>
          Enter the 6-digit code sent to <strong>{email.trim()}</strong>.
        </p>
      )}
      <Form method="post" onSubmit={submit}>
        <fieldset disabled={busy || view === null}>
          {sent ? (
            <label>
              Sign-in code
              <Input
                key="code"
                name="code"
                autoFocus
                autoComplete="one-time-code"
                inputMode="numeric"
                required
                pattern="[0-9]{6}"
                maxLength={6}
              />
            </label>
          ) : (
            <>
              {signup && (
                <label>
                  Name
                  <Input
                    type="text"
                    name="name"
                    autoComplete="name"
                    defaultValue={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={100}
                    required
                  />
                </label>
              )}
              <label>
                Email address
                <Input
                  type="email"
                  name="email"
                  autoComplete={password ? "username" : "email"}
                  autoCapitalize="none"
                  spellCheck={false}
                  defaultValue={email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={254}
                  required
                />
              </label>
              {password && <PasswordField create={signup} />}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <Pressable
            className="accountContinue"
            type="submit"
            disabled={!password && !sent && remaining > 0}
          >
            {submitLabel()}
            <ArrowRight size={17} aria-hidden="true" />
          </Pressable>
        </fieldset>
      </Form>
      {sent ? (
        <footer>
          <Pressable
            disabled={busy}
            onClick={() => {
              setSent(false);
              setRemaining(0);
              setError("");
            }}
          >
            Change email
          </Pressable>
          <Pressable disabled={busy || remaining > 0} onClick={send}>
            {action === "send" ? "Sending…" : remaining ? "Resend in " + remaining + "s" : "Resend code"}
          </Pressable>
        </footer>
      ) : (
        <footer>
          {codes && !signup && method === "password" && (
            <Pressable
              className="w-full"
              disabled={busy}
              onClick={() => {
                selectCode(!useCode);
                setError("");
              }}
            >
              {useCode ? "Use password" : "Use email code"}
            </Pressable>
          )}
          {signup ? "Already have an account?" : "New to Reports?"}
          <Link
            prefetch={false}
            href={
              (signup ? "/sign-in" : "/sign-up") +
              "?redirect_url=" +
              encodeURIComponent(target)
            }
          >
            {signup ? "Sign in" : "Sign up"}
          </Link>
        </footer>
      )}
    </section>
  );
}

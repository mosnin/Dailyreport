"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { authClient, signOut } from "@/lib/auth-client";

// Fragments stay in the browser through the initial HTTP redirect. Carry
// known curriculum views through form switches and email verification too.
function listenForView(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}
function curriculumView() {
  const hash = window.location.hash;
  return /^#(table|pages|tree|mermaid|mastery|graph|curricula|analytics|evidence|agents)$/.test(hash) ? hash : "";
}

type AccountFormProps = {
  signup: boolean;
  next: string;
  pending: boolean;
  method: "email" | "provider" | "unavailable";
  failed: boolean;
};

export function AccountForm({ signup, next, pending, method, failed }: AccountFormProps) {
  const view = useSyncExternalStore(listenForView, curriculumView, () => "");
  const target = /^\/learn(?:\?|$)/.test(next) && !next.includes("#") ? next + view : next;
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (!remaining) return;
    const timer = setTimeout(() => setRemaining(remaining - 1), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);

  async function send() {
    if (busy || remaining) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(), type: "sign-in",
      });
      if (error) {
        if (error.status === 429) setRemaining(60);
        setError(error.status === 429 ? "Please wait a minute before requesting another code." :
          "We couldn’t send a code. Check your email address and try again.");
        return;
      }
      setSent(true);
      setCode("");
      setRemaining(30);
    } catch {
      setError("Couldn’t reach Reports. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sent) return send();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await authClient.signIn.emailOtp({
        email: email.trim(), otp: code, ...(name.trim() ? { name: name.trim() } : {}),
      });
      if (error) {
        setError(error.status === 429 ? "Too many attempts. Please wait a minute and request a new code." :
          "That code is invalid or expired. Check the most recent email or request a new code.");
        setBusy(false);
        return;
      }
      window.location.replace(target);
    } catch {
      setError("Couldn’t verify that code. Check your connection and try again.");
      setBusy(false);
    }
  }

  if (pending) return (
    <section className="accountCard">
      <h1>Connect your existing account</h1>
      <p>Your email is verified. The site administrator needs to finish linking your previous Reports account. Your entries are unchanged.</p>
      <button className="accountContinue" onClick={async () => { if (await signOut()) window.location.replace("/"); }}>Sign out</button>
    </section>
  );

  if (method === "unavailable") return (
    <section className="accountCard">
      <h1>Sign-in is temporarily unavailable</h1>
      <p>We couldn’t reach the account service. Your saved entries are unchanged.</p>
      <button className="accountContinue" onClick={() => window.location.reload()}>Retry</button>
    </section>
  );

  async function verifyAccount() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await authClient.signIn.social({
        provider: "reports",
        callbackURL: target,
        errorCallbackURL: "/sign-in?redirect_url=" + encodeURIComponent(target),
      });
      if (response.error || !response.data?.url) throw new Error();
    } catch {
      setError("Couldn’t open sign-in. Please try again.");
      setBusy(false);
    }
  }

  if (method === "provider") return (
    <section className="accountCard">
      <h1>{signup ? "Create your account" : "Sign in to Reports"}</h1>
      <p>{signup ? "Use one email for daily reports, trackers and Applied IQ." :
        "Continue with the same email you used for your reports and curriculum."}</p>
      {(error || failed) && <p role="alert">{error || "Sign-in was interrupted. Verify your email and try again."}</p>}
      <button className="accountContinue" disabled={busy} onClick={verifyAccount}>
        {busy ? "Opening sign-in…" : "Continue to sign in"} <ArrowRight size={18} />
      </button>
      <footer>Verify your email on accounts.reports.quest to continue.</footer>
    </section>
  );

  return (
    <section className="accountCard">
      <h1>{sent ? "Check your email" : signup ? "Create your account" : "Sign in"}</h1>
      <p aria-live="polite">
        {sent ? <>Enter the 6-digit code sent to <strong>{email.trim()}</strong>. It expires in 5 minutes.</>
          : signup ? "One account for daily reports, trackers and Applied IQ."
          : "Use your Reports email. We’ll send you a one-time code."}
      </p>
      <form method="post" onSubmit={submit}>
        {sent ? (
          <label>Sign-in code
            <input key="code" autoFocus autoComplete="one-time-code" inputMode="numeric"
              value={code} required pattern="[0-9]{6}" maxLength={6}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} />
          </label>
        ) : (
          <>
            {signup && <label>Name
              <input type="text" name="name" autoComplete="name" value={name}
                onChange={(event) => setName(event.target.value)} maxLength={100} required />
            </label>}
            <label>Email address
              <input key="email" type="email" name="email" autoComplete="email" value={email}
                onChange={(event) => setEmail(event.target.value)} maxLength={254} required />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="accountContinue" type="submit" disabled={busy || (!sent && remaining > 0)}>
          {busy ? (sent ? "Checking…" : "Sending…") : sent ? "Continue" : remaining ? `Send code in ${remaining}s` : "Send code"}
          <ArrowRight size={16} />
        </button>
      </form>
      {sent ? (
        <footer>
          <button disabled={busy} onClick={() => { setSent(false); setRemaining(0); setError(""); }}>Change email</button>
          <button disabled={busy || remaining > 0} onClick={send}>
            {remaining ? `Resend in ${remaining}s` : "Resend code"}
          </button>
        </footer>
      ) : (
        <footer>
          {signup ? "Already have an account?" : "New to Reports?"}
          <Link href={(signup ? "/sign-in" : "/sign-up") + "?redirect_url=" + encodeURIComponent(target)}>
            {signup ? "Sign in" : "Sign up"}
          </Link>
        </footer>
      )}
    </section>
  );
}

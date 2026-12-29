"use client";

import { Pressable } from "@/components/ui/button";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LaunchScreen } from "@/components/LaunchScreen";
import { installed } from "@/lib/app-launch";
import { clearStudyDrafts } from "@/lib/study-draft";
import { authClient, signOut } from "@/lib/auth-client";

// A tab keeps its original principal until a full account change. Requests
// that race that navigation must never apply to the next signed-in account.
const Account = createContext("");
export const useExpectedAccount = () => useContext(Account);

function changeAccount(signedIn: boolean) {
  clearStudyDrafts();
  window.location.replace(signedIn ? window.location.href : installed() ? "/sign-in" : "/");
}

// A back/forward cache entry includes the old document and all open dialogs.
// Conceal it before the browser freezes it. The same account can then resume
// an unfinished edit, even if a previous attempt to go online failed.
function HistoryReturn({ account }: { account: string }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const lock = () => { document.documentElement.dataset.accountLocked = ""; };
    const freeze = (event: PageTransitionEvent) => { if (event.persisted) lock(); };
    const restore = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      lock();
      setFailed(false);
      setAttempt(value => value + 1);
    };
    window.addEventListener("pagehide", freeze);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pagehide", freeze);
      window.removeEventListener("pageshow", restore);
      delete document.documentElement.dataset.accountLocked;
    };
  }, []);

  useEffect(() => {
    if (!attempt) return;
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    const stop = () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
    window.addEventListener("pagehide", stop);
    void authClient.getSession({
      query: { disableCookieCache: true },
      fetchOptions: { cache: "no-store", signal: controller.signal },
    }).then(({ data, error }) => {
      if (!active) return;
      if (error) return setFailed(true);
      if (data?.user.id !== account) return changeAccount(Boolean(data?.user.id));
      delete document.documentElement.dataset.accountLocked;
      setAttempt(0);
    }).catch(() => { if (active) setFailed(true); }).finally(() => clearTimeout(timer));
    return () => {
      stop();
      window.removeEventListener("pagehide", stop);
    };
  }, [account, attempt]);

  return attempt ? createPortal(
    <div className="rq-restore">
      {failed ? <main className="p-8 text-center" role="alert">
        <p>Reconnect to confirm your account.</p>
        <Pressable className="mt-4 underline" onClick={() => {
          setFailed(false);
          setAttempt(value => value + 1);
        }}>Try again</Pressable>
      </main> : <LaunchScreen />}
    </div>, document.body,
  ) : null;
}

export function AccountBoundary({ account, children }: { account: string; children: ReactNode }) {
  const { data, isPending, error } = authClient.useSession();
  const id = data?.user.id;
  useEffect(() => {
    if (!isPending && !error && account !== id) {
      // A full navigation discards the old account's graph, queries and drafts.
      changeAccount(Boolean(id));
    }
  }, [account, id, isPending, error]);
  useEffect(() => {
    const leave = () => void signOut();
    window.addEventListener("applied-iq:sign-out", leave);
    return () => window.removeEventListener("applied-iq:sign-out", leave);
  }, []);
  if (error && !id)
    return (
      <main className="p-8" role="alert">
        We couldn’t confirm you’re signed in.{" "}
        <Pressable className="underline" onClick={() => location.reload()}>
          Try again
        </Pressable>
      </main>
    );
  if (!isPending && account !== id) return null;
  return (
    <Account.Provider value={account}>
      <HistoryReturn account={account} />
      {children}
    </Account.Provider>
  );
}

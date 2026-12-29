"use client";

import { Pressable } from "@/components/ui/button";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { clearStudyDrafts } from "@/lib/study-draft";
import { authClient, signOut } from "@/lib/auth-client";

// A tab keeps its original principal until a full account change. Requests
// that race that navigation must never apply to the next signed-in account.
const Account = createContext("");
export const useExpectedAccount = () => useContext(Account);

export function AccountBoundary({ account, children }: { account: string; children: ReactNode }) {
  const { data, isPending, error } = authClient.useSession();
  const id = data?.user.id;
  useEffect(() => {
    if (!isPending && !error && account !== id) {
      // A full navigation discards the old account's graph, queries and drafts.
      clearStudyDrafts();
      window.location.replace(id ? window.location.href : "/");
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
        Couldn’t refresh your session.{" "}
        <Pressable className="underline" onClick={() => location.reload()}>
          Retry
        </Pressable>
      </main>
    );
  if (!isPending && account !== id) return null;
  return <Account.Provider value={account}>{children}</Account.Provider>;
}

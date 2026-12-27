"use client";
import { useAuth, useClerk } from "@clerk/nextjs";
import { useEffect, type ReactNode } from "react";

// The server makes the access decision. Reset React and the graph on account change.
export function AccountBoundary({ account, children }: { account: string; children: ReactNode }) {
  const { isLoaded, userId } = useAuth();
  const { signOut } = useClerk();
  useEffect(() => {
    if (isLoaded && account !== userId) window.location.replace(userId ? "/learn" : "/sign-in");
  }, [account, userId, isLoaded]);
  useEffect(() => {
    const leave = () => {
      void signOut({ redirectUrl: "/" });
    };
    window.addEventListener("applied-iq:sign-out", leave);
    return () => window.removeEventListener("applied-iq:sign-out", leave);
  }, [signOut]);
  if (isLoaded && account !== userId) return null;
  return children;
}

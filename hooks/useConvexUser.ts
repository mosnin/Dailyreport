"use client";

import { useUser } from "@clerk/nextjs";
import { useMutation, useQuery, useConvexAuth } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useEffect, useState } from "react";

export function useConvexUser() {
  const { user: clerkUser, isLoaded: clerkLoaded } = useUser();
  const { isAuthenticated, isLoading: convexAuthLoading } = useConvexAuth();
  const [failure, setFailure] = useState<{ id: string; message: string }>();
  const getOrCreate = useMutation(api.users.getOrCreate);
  const id = clerkUser?.id;
  const email = clerkUser?.primaryEmailAddress?.emailAddress ?? "";
  const name = clerkUser?.fullName ?? email;
  const record = useQuery(api.users.getByClerkId, isAuthenticated && id ? { clerkId: id } : "skip");

  // A query subscription is shared by the sidebar, page and command palette.
  // Only the initial gate can observe a new account before it has a profile.
  useEffect(() => {
    if (!id || !isAuthenticated || record !== null) return;
    let active = true;
    getOrCreate({ email, name }).catch(() => {
      if (active) setFailure({ id, message: "Couldn't create your Reports profile." });
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, id, email, name, record, getOrCreate]);

  const convexUser = isAuthenticated && id && (!record || record.clerkId === id) ? record : undefined;
  return {
    clerkUser,
    convexUser,
    convexUserId: convexUser?._id ?? null,
    isLoading: !clerkLoaded || convexAuthLoading,
    isAuthenticated,
    createError: failure && failure.id === id && !convexUser ? failure.message : null,
  };
}

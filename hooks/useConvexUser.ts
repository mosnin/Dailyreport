"use client";

import { useQuery, useConvexAuth } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";

export function useConvexUser() {
  const { data, isPending } = authClient.useSession();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const account = data?.user;
  const record = useQuery(api.users.current, isAuthenticated && account ? {} : "skip");
  // Hide stale subscriptions immediately when another tab changes accounts.
  const convexUser = isAuthenticated && account && record?.authId === account.id ? record : undefined;
  return {
    account,
    convexUser,
    convexUserId: convexUser?._id ?? null,
    isLoading: isPending || isLoading,
    isAuthenticated,
    createError: isAuthenticated && record === null,
  };
}

"use client";

import { convexClient } from "@convex-dev/better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { emailOTPClient } from "better-auth/client/plugins";
import { toast } from "@/components/ui/notifications";

export const authClient = createAuthClient({
  plugins: [emailOTPClient(), convexClient()],
});

export async function signOut() {
  try {
    const result = await authClient.signOut();
    if (result.error) throw new Error();
    // AccountBoundary redirects after Better Auth refreshes all open tabs.
    // Navigating during the session refresh cancels it in WebKit.
    return true;
  } catch {
    toast.error("Couldn’t sign out. Check your connection and try again.");
    return false;
  }
}

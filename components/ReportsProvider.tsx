"use client";

import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react";
import { authClient } from "@/lib/auth-client";
import { useState } from "react";
import { ConvexReactClient } from "convex/react";

export function ReportsProvider({ children, token }: { children: React.ReactNode; token: string }) {
  const [convex] = useState(() => new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!));
  return (
    <ConvexBetterAuthProvider client={convex} authClient={authClient} initialToken={token}>
      {children}
    </ConvexBetterAuthProvider>
  );
}

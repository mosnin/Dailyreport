"use client";

import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react";
import { authClient } from "@/lib/auth-client";
import { PrivateProvider } from "@/lib/report-hooks";
import { useState } from "react";
import { ConvexReactClient } from "convex/react";

export function ReportsProvider({children, token, account}:{children:React.ReactNode;token:string;account:string}) {
  if (process.env.NEXT_PUBLIC_REPORTS_BACKEND === "private")
    return <PrivateProvider account={account} key={account}>{children}</PrivateProvider>;
  return <LiveConvex token={token}>{children}</LiveConvex>;
}

function LiveConvex({ children, token }: { children: React.ReactNode; token: string }) {
  const [convex] = useState(() => new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!));
  return (
    <ConvexBetterAuthProvider client={convex} authClient={authClient} initialToken={token}>
      {children}
    </ConvexBetterAuthProvider>
  );
}

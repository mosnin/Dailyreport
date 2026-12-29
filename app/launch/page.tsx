"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LaunchScreen } from "@/components/LaunchScreen";
import { Button } from "@/components/ui/button";

// This installed-app entry point contains no records or session data. Move
// immediately to the protected layout, which resolves the account and login.
export default function LaunchPage() {
  const router = useRouter();
  const started = useRef(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      router.replace("/today", { scroll: false });
    }
    const timer = window.setTimeout(() => setSlow(true), 12_000);
    return () => window.clearTimeout(timer);
  }, [router]);

  if (slow) return (
    <main className="rq-launch">
      <div className="text-center space-y-4">
        <h1 className="text-lg font-medium" role="status">Reports is taking longer to open</h1>
        <Button onClick={() => location.replace("/today")}>Try again</Button>
      </div>
    </main>
  );
  return (
    <>
      <LaunchScreen />
      <noscript>Enable JavaScript to open Reports.</noscript>
    </>
  );
}

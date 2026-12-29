"use client";

import { Button } from "@/components/ui/button";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <main className="min-h-dvh grid place-items-center p-6">
      <div className="text-center space-y-4 max-w-sm">
        <h1 className="text-xl font-medium" role="alert">We couldn’t open this page</h1>
        <Button onClick={reset}>Try again</Button>
      </div>
    </main>
  );
}

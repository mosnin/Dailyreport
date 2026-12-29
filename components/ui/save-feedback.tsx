"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CircleCheck } from "@/components/icons";

/** Mount only for a pending request. A later save always starts fresh. */
export function WaitingForSave() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 5000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <span role="status" className={slow ? "rq-wait text-sm text-muted-foreground" : "sr-only"}>
      {slow ? "Still saving. Keep this tab open." : "Saving…"}
    </span>
  );
}

export function StudyReceipt({ id, label }: { id: string; label: string }) {
  return (
    <div className="rq-receipt" role="status">
      <CircleCheck size={16} />
      <span>{label}</span>
      <Link className="rq-text-link min-h-11" href={"/reports/education?entry=" + encodeURIComponent(id)}>
        View session
      </Link>
    </div>
  );
}

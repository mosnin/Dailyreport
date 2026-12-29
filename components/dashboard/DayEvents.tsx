"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import Link from "next/link";
import { Collapsible } from "@cloudflare/kumo/primitives/collapsible";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAction, useQuery } from "@/lib/report-hooks";
import { CalendarRange, ChevronDown } from "@/components/icons";
import { Pressable } from "@/components/ui/button";

export function DayEvents({ userId, date }: { userId: Id<"users">; date: string }) {
  const links = useQuery(api.integrations.getUserIntegrations, { userId });
  const account = links?.find(({ platform }) => platform === "googlecalendar");
  if (!account) return null;
  return <CalendarRead key={account.connectedAt} userId={userId} date={date} />;
}

function CalendarRead({ userId, date }: { userId: Id<"users">; date: string }) {
  const read = useAction(api.integrations.events);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Awaited<ReturnType<typeof read>>>();
  const [busy, setBusy] = useState(false);
  async function show() {
    if (busy) return;
    setBusy(true);
    try {
      setStatus(await read({ userId, date }));
    } catch {
      setStatus({ status: "unavailable" });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Collapsible.Root
      className="mt-4"
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (value && !status) void show();
      }}
    >
      <Collapsible.Trigger className="rq-text-link w-full min-h-11">
        <CalendarRange /> Events on {format(parseISO(date), "MMM d")} <ChevronDown className="ml-auto" />
      </Collapsible.Trigger>
      <Collapsible.Panel className="pt-2 text-sm">
        <div role="status" aria-live="polite" aria-busy={busy}>
          {busy ? (
            "Reading Google Calendar…"
          ) : status?.status === "ok" ? (
            <>
              <p className="text-xs text-muted-foreground mb-2">
                Google Calendar · {status.zone.replace(/_/g, " ")}
              </p>
              {!status.items.length ? (
                <p>No events for this day.</p>
              ) : (
                <ol>
                  {status.items.map((item, index) => (
                    <li
                      key={index}
                      className="grid grid-cols-[5.5rem_1fr] gap-2 py-2 border-b border-border/40"
                    >
                      <span className="text-muted-foreground tabular-nums">{item.time}</span>
                      <span className="wrap-anywhere">{item.title}</span>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : status?.status === "disconnected" ? (
            <p>
              Reconnect Google Calendar in{" "}
              <Link className="rq-text-link min-h-11 underline" href="/settings#tools">
                Settings
              </Link>
              .
            </p>
          ) : (
            <p>Couldn’t load events from Google Calendar.</p>
          )}
        </div>
        {status?.status === "ok" && status.items.length === 8 && (
          <p className="text-xs text-muted-foreground mt-2">Showing the first 8 events.</p>
        )}
        {status?.status !== "disconnected" && !busy && (
          <Pressable className="rq-text-link min-h-11" onClick={show}>
            {status?.status === "ok" ? "Refresh events" : "Try again"}
          </Pressable>
        )}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}

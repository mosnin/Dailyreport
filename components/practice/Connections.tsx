"use client";
import { useExpectedAccount } from "@/components/AccountBoundary";
import { useState, Suspense } from "react";
import { useQuery, useRefreshReports } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/notifications";
import { Collapsible } from "@cloudflare/kumo/primitives/collapsible";
import { ChevronDown } from "@/components/icons";
import { openLink, toolNames, useIntegrationNotice } from "@/lib/tool-links";
import { useSearchParams } from "next/navigation";

const platforms = ["clickup", "trello"] as const;
type Platform = (typeof platforms)[number];
function ImportPanel({ userId }: { userId: Id<"users"> }) {
  const account = useExpectedAccount();
  const search = useSearchParams();
  const [open, show] = useState(() => platforms.some((p) => p === search.get("connection")));
  const [busy, wait] = useState("");
  const [stale, expire] = useState<Partial<Record<Platform, boolean>>>({});
  const accounts = useQuery(api.integrations.getUserIntegrations, open ? { userId } : "skip");
  useIntegrationNotice(accounts);
  const refresh = useRefreshReports();
  async function run(platform: Platform, linked: boolean) {
    if (busy) return;
    wait(platform);
    const name = toolNames[platform];
    try {
      if (!linked) {
        await openLink(platform, "projects", account);
        return;
      }
      const response = await fetch("/api/integrations/sync", {
        method: "POST",
        headers: { "content-type": "application/json", "X-Reports-Account": account },
        body: JSON.stringify({ platform }),
      });
      if (response.status === 403) {
        expire((prev) => ({ ...prev, [platform]: true }));
        toast.error("Reconnect " + name + " to import projects.");
        return;
      }
      const result = await response.json();
      if (!response.ok || !Number.isInteger(result?.created) || !Number.isInteger(result?.updated))
        throw Error();
      if (!result.created && !result.updated) {
        toast("No open projects found in " + name + ".");
        return;
      }
      refresh();
      toast.success(name + " · " + result.created + " added, " + result.updated + " updated.");
    } catch {
      toast.error("Couldn’t reach " + name + ". Try again later.");
    } finally {
      wait("");
    }
  }
  return (
    <Collapsible.Root open={open} onOpenChange={show} className="rq-plan-import">
      <Collapsible.Trigger className="rq-text-link min-h-11">
        Import from ClickUp or Trello <ChevronDown />
      </Collapsible.Trigger>
      <Collapsible.Panel>
        <p className="text-sm text-muted-foreground mt-2 mb-1">
          Import up to 100 Trello boards or ClickUp spaces. Sync updates names and links. Your deadlines, notes and progress stay the same.
        </p>
        {platforms.map((platform) => {
          const linked = !stale[platform] && !!accounts?.some((a) => a.platform === platform && a.connected);
          const label = linked ? "Sync" : stale[platform] ? "Reconnect" : "Connect";
          return (
            <div key={platform} className="flex justify-between items-center py-2">
              {toolNames[platform]}
              <Button
                aria-label={label + " " + toolNames[platform]}
                variant="secondary"
                disabled={!!busy || !accounts}
                onClick={() => run(platform, linked)}
              >
                {busy === platform ? linked ? "Syncing…" : "Connecting…" : label}
              </Button>
            </div>
          );
        })}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
export function ProjectConnections(props: { userId: Id<"users"> }) {
  return (
    <Suspense fallback={null}>
      <ImportPanel {...props} />
    </Suspense>
  );
}

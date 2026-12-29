"use client";
import { useState } from "react";
import { useQuery, useMutation } from "@/lib/report-hooks";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/notifications";
import { Collapsible } from "@cloudflare/kumo/primitives/collapsible";
import { ChevronDown } from "@/components/icons";

const platforms = ["clickup", "trello"] as const;
type Platform = (typeof platforms)[number];
const names = { clickup: "ClickUp", trello: "Trello" };
export function ProjectConnections({ userId }: { userId: Id<"users"> }) {
  const [open, show] = useState(false);
  const [busy, wait] = useState("");
  const accounts = useQuery(api.integrations.getUserIntegrations, open ? { userId } : "skip");
  const importProjects = useMutation(api.projects.syncFromConnector);
  async function run(platform: Platform, connectionId?: string) {
    if (busy) return;
    wait(platform);
    const name = names[platform];
    try {
      if (!connectionId) {
        const res = await fetch("/api/integrations/connect?platform=" + platform.toUpperCase());
        const { redirectUrl } = await res.json();
        if (!res.ok || !redirectUrl || new URL(redirectUrl).protocol !== "https:") throw Error();
        window.location.assign(redirectUrl);
      } else {
        const res = await fetch("/api/integrations/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ platform, connectionId }),
        });
        const data = await res.json();
        if (!res.ok || !Array.isArray(data.projects)) throw Error();
        const result = await importProjects({ userId, source: platform, projects: data.projects });
        toast.success(name + " · " + result.created + " added, " + result.updated + " updated.");
      }
    } catch {
      toast.error("Couldn’t reach " + name + ". Try again later.");
    } finally {
      wait("");
    }
  }
  return (
    <Collapsible.Root open={open} onOpenChange={show} className="rq-plan-import">
      <Collapsible.Trigger className="rq-text-link min-h-11">
        Import from ClickUp or Trello
        <ChevronDown />
      </Collapsible.Trigger>
      <Collapsible.Panel>
        {platforms.map((platform) => {
          const account = accounts?.find((a) => a.platform === platform && a.connected);
          const action = account ? "Sync" : "Connect";
          return (
            <div key={platform} className="flex justify-between items-center py-2">
              {names[platform]}
              <Button
                aria-label={action + " " + names[platform]}
                variant="secondary"
                disabled={!!busy || !accounts}
                onClick={() => run(platform, account?.composioConnectionId)}
              >
                {busy === platform ? "Working…" : action}
              </Button>
            </div>
          );
        })}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}

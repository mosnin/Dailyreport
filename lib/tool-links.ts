"use client";
import { useEffect } from "react";
import { toast } from "@/components/ui/notifications";
import type { Toolkit } from "./composio";

export const toolNames: Record<Toolkit | "gmail" | "asana" | "slack" | "notion", string> = {
  googlecalendar: "Google Calendar",
  gmail: "Gmail",
  slack: "Slack",
  asana: "Asana",
  notion: "Notion",
  trello: "Trello",
  clickup: "ClickUp",
};

export async function openLink(platform: Toolkit, from: "settings" | "projects", account: string) {
  const response = await fetch("/api/integrations/connect", {
    method: "POST",
    headers: { "content-type": "application/json", "X-Reports-Account": account },
    body: JSON.stringify({ platform, from }),
  });
  const data = await response.json();
  if (!response.ok || !data?.redirectUrl) throw Error();
  const link = new URL(data.redirectUrl);
  if (link.origin !== "https://connect.composio.dev" || link.username || link.password) throw Error();
  window.location.assign(link.href);
}

export function useIntegrationNotice(entries?: readonly { platform: string }[]) {
  useEffect(() => {
    if (!entries) return;
    const url = new URL(window.location.href);
    const key = url.searchParams.get("connection");
    if (!key) return;
    if (key === "retry") toast.error("Couldn’t confirm this connection. Connect again in Settings.");
    else if (Object.hasOwn(toolNames, key) && entries.some((entry) => entry.platform === key))
      toast.success(toolNames[key as Toolkit] + " connected.");
    url.searchParams.delete("connection");
    history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [entries]);
}

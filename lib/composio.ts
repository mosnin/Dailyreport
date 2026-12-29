import { z } from "zod";
import { fromZonedTime } from "date-fns-tz";
import { isDay, shiftDay } from "./progress";

const root = "https://backend.composio.dev/api/v3.1";
export const tools = ["trello", "clickup", "googlecalendar"] as const;
export type Toolkit = (typeof tools)[number];

export class Disconnected extends Error {}
export class ProviderUnavailable extends Error {}

const identifier = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9_-]+$/);
const session = z.object({ session_id: identifier });
const link = z.object({ connected_account_id: identifier, redirect_url: z.string().url() });
const account = z.object({
  id: identifier,
  user_id: z.string(),
  status: z.string(),
  toolkit: z.object({ slug: z.string() }),
  is_disabled: z.boolean().optional(),
  auth_config: z.object({ is_disabled: z.boolean().optional() }).optional(),
});
const response = z.object({ data: z.unknown(), status: z.number() });

async function request(apiKey: string, path: string, body?: Record<string, unknown>): Promise<unknown> {
  if (!apiKey) throw new ProviderUnavailable();
  const res = await fetch(root + path, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", "x-api-key": apiKey },
    ...(body ? { body: JSON.stringify(body) } : {}),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    if (path.startsWith("/connected_accounts/") && res.status === 404) throw new Disconnected();
    throw new ProviderUnavailable();
  }
  return res.json();
}

export async function startLink(apiKey: string, owner: string, platform: Toolkit, callbackUrl: string) {
  const { session_id } = session.parse(
    await request(apiKey, "/tool_router/session", {
      user_id: owner,
      toolkits: { enable: [platform] },
    }),
  );
  const { connected_account_id, redirect_url } = link.parse(
    await request(apiKey, "/tool_router/session/" + session_id + "/link", {
      toolkit: platform,
      callback_url: callbackUrl,
    }),
  );
  const url = new URL(redirect_url);
  if (url.origin !== "https://connect.composio.dev" || url.username || url.password)
    throw new ProviderUnavailable();
  return { connectionId: connected_account_id, redirectUrl: url.href };
}
export async function verifyConnection(apiKey: string, owner: string, platform: Toolkit, id: string) {
  if (!owner || !identifier.safeParse(id).success) throw new Disconnected();
  const result = account.safeParse(await request(apiKey, "/connected_accounts/" + id));
  if (!result.success) throw new Disconnected();
  const info = result.data;
  if (
    info.id !== id ||
    info.user_id !== owner ||
    info.status !== "ACTIVE" ||
    info.toolkit.slug.toLowerCase() !== platform ||
    info.auth_config?.is_disabled ||
    info.is_disabled
  )
    throw new Disconnected();
}

async function proxy(
  apiKey: string,
  owner: string,
  connectedId: string,
  endpoint: string,
  params: Record<string, string> = {},
) {
  const result = response.parse(
    await request(apiKey, "/tools/execute/proxy", {
      user_id: owner,
      connected_account_id: connectedId,
      endpoint,
      method: "GET",
      parameters: Object.entries(params).map(([name, value]) => ({ name, value, type: "query" })),
    }),
  );
  if (result.status === 401 || result.status === 403) throw new Disconnected();
  if (result.status < 200 || result.status >= 300) throw new ProviderUnavailable();
  return result.data;
}

const providerId = z.union([z.string(), z.number().int()]).transform(String).pipe(identifier);
const record = z.object({ id: providerId, name: z.string().trim().min(1) });
const board = record.extend({
  desc: z.string().nullish(),
  shortUrl: z.string().nullish(),
  url: z.string().nullish(),
  closed: z.boolean().optional(),
});
const space = record.extend({ archived: z.boolean().optional() });
const teams = z.object({ teams: z.array(z.object({ id: providerId })) });
const spaces = z.object({ spaces: z.array(space) });
const tasks = z.object({
  tasks: z.array(
    record.extend({
      status: z.union([z.string(), z.object({ status: z.string() })]).nullish(),
      url: z.string().nullish(),
      due_date: z.union([z.string(), z.number()]).nullish(),
    }),
  ),
});
export type SyncProject = {
  externalId: string;
  title: string;
  description?: string;
  externalUrl?: string;
  progress?: number;
  status?: string;
  dueDate?: string;
};

function linkTo(raw: string | null | undefined, domain: string) {
  if (!raw) return;
  try {
    const url = new URL(raw);
    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (url.hostname === domain || url.hostname.endsWith("." + domain))
    )
      return url.href;
  } catch {
    return;
  }
}
function dueDate(value: string | number | null | undefined) {
  if (!value) return;
  const date = new Date(Number(value));
  if (Number.isFinite(date.getTime())) return date.toISOString().slice(0, 10);
}
function toProject(status?: string) {
  const text = status?.trim().toLowerCase() ?? "";
  if (/^(done|complete|completed|closed|finished)$/.test(text)) return { status: "done", progress: 100 };
  if (/blocked|on hold/.test(text)) return { status: "blocked" };
  if (/backlog|to do|todo|planning/.test(text)) return { status: "planning" };
  return { status: "active" };
}

// A browser can select a provider. Account and URL always come from the server.
export async function projectList(key: string, owner: string, platform: "trello" | "clickup", id: string) {
  await verifyConnection(key, owner, platform, id);
  const projects: SyncProject[] = [];
  const get = (url: string, params?: Record<string, string>) => proxy(key, owner, id, url, params);
  if (platform === "trello") {
    const rows = z.array(board).parse(
      await get("https://api.trello.com/1/members/me/boards", {
        filter: "open",
        fields: "name,desc,url,shortUrl,closed",
      }),
    );
    for (const b of rows)
      if (!b.closed)
        projects.push({
          externalId: "trello:" + b.id,
          title: b.name,
          description: b.desc || undefined,
          externalUrl: linkTo(b.url ?? b.shortUrl, "trello.com"),
        });
  } else {
    const base = "https://api.clickup.com/api/v2/team";
    const { teams: list } = teams.parse(await get(base));
    for (const team of list.slice(0, 3)) {
      const { spaces: items } = spaces.parse(await get(base + "/" + team.id + "/space", { archived: "false" }));
      for (const s of items) if (!s.archived) projects.push({ externalId: "clickup:" + s.id, title: s.name });
    }
    if (!projects.length && list.length) {
      const { tasks: items } = tasks.parse(await get(base + "/" + list[0].id + "/task"));
      for (const t of items.slice(0, 50)) {
        const status = typeof t.status === "string" ? t.status : t.status?.status;
        projects.push({
          externalId: "clickup:" + t.id,
          title: t.name,
          externalUrl: linkTo(t.url, "clickup.com"),
          dueDate: dueDate(t.due_date),
          ...toProject(status),
        });
      }
    }
  }
  return [...new Map(projects.map((p) => [p.externalId, p])).values()].slice(0, 100);
}

const events = z.object({
  items: z
    .array(
      z.object({
        summary: z.string().optional(),
        start: z.object({ dateTime: z.string().optional() }).optional(),
      }),
    )
    .default([]),
});
export async function calendarEvents(key: string, owner: string, id: string, date: string, timeZone: string) {
  if (!isDay(date)) throw Error("Choose a valid date.");
  const midnight = (d: string) => fromZonedTime(d + "T00:00:00", timeZone).toISOString();
  const from = midnight(date);
  const until = midnight(shiftDay(date, 1));
  await verifyConnection(key, owner, "googlecalendar", id);
  const data = await proxy(key, owner, id, "https://www.googleapis.com/calendar/v3/calendars/primary/events", {
    timeMin: from,
    timeMax: until,
    timeZone,
    maxResults: "8",
    singleEvents: "true",
    orderBy: "startTime",
    fields: "items(summary,start)",
  });
  const { items } = events.parse(data);
  const clock = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
  });
  return items.slice(0, 8).map((event) => ({
    title: event.summary || "Untitled",
    time: event.start?.dateTime ? clock.format(new Date(event.start.dateTime)) : "All day",
  }));
}

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { getFunctionName, type FunctionReference } from "convex/server";
import {
  useAction as liveAction,
  useQuery as liveQuery,
  useMutation as liveMutation,
  useConvexAuth as liveAuth,
} from "convex/react";

type Ref = FunctionReference<"query" | "mutation" | "action">;
type Args = Record<string, unknown>;
type Call = { name: string; args: Args };
type Body =
  | { kind: "query"; calls: Call[] }
  | { kind: "action" | "mutation"; call: Call };
type Update = (
  cache: {
    getQuery: (ref: Ref, args: Args) => unknown;
    setQuery: (ref: Ref, args: Args, value: unknown) => void;
  },
  args: Args,
) => void;
type Entry = { data?: unknown; events: Set<() => void> };
const id = (ref: Ref, args: Args) =>
  JSON.stringify({ name: getFunctionName(ref), args });

class InvalidQuery extends Error {}

// Subscriptions belong to a single signed-in account. Only operation names
// and arguments go over the wire. The server verifies the session again on
// each request and rejects a tab that still refers to a previous account.
export class Reader {
  items = new Map<string, Entry>();
  pending = new Set<string>();
  queued = false;
  channel?: BroadcastChannel;
  generation = 0;
  warned = false;
  private reading = 0;
  constructor(readonly account: string) {}
  private async send(body: Body) {
    const response = await fetch("/api/records", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      // The records endpoint allows up to 60 seconds. Give it time to
      // answer, but never leave a save button waiting indefinitely.
      signal: AbortSignal.timeout(65_000),
      headers: {
        "Content-Type": "application/json",
        "X-Reports-Account": this.account,
      },
      body: JSON.stringify(body),
    });
    if (response.status === 401) {
      location.replace("/");
      throw Error("Your session has ended");
    }
    if (body.kind === "query" && response.status === 400)
      throw new InvalidQuery("Could not read the selected entries.");
    if (!response.ok)
      throw Error(
        response.status === 409
          ? "Report changed. Read the latest version."
          : "Could not complete that request.",
      );
    return (await response.json()).value;
  }

  private change(key: string, value: unknown) {
    const item = this.items.get(key);
    if (!item || JSON.stringify(item.data) === JSON.stringify(value)) return;
    item.data = value;
    item.events.forEach((notify) => notify());
  }

  private queue(key: string) {
    this.pending.add(key);
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      const keys = [...this.pending];
      this.pending.clear();
      for (let i = 0; i < keys.length; i += 48)
        void this.refresh(keys.slice(i, i + 48), this.generation);
    });
  }
  private async refresh(keys: string[], generation: number) {
    this.reading++;
    try {
      const values = await this.send({
        kind: "query",
        calls: keys.map((k) => JSON.parse(k)),
      });
      if (generation !== this.generation) return;
      keys.forEach((key, i) => this.change(key, values[i]));
      this.warned = false;
    } catch (error) {
      // Split invalid selections only. Retrying a canceled batch during page
      // navigation would issue a separate failed request for every field.
      if (
        generation !== this.generation ||
        !keys.some((key) => this.items.has(key))
      )
        return;
      if (error instanceof InvalidQuery && keys.length > 1) {
        const middle = Math.floor(keys.length / 2);
        await this.refresh(keys.slice(0, middle), generation);
        await this.refresh(keys.slice(middle), generation);
      } else if (!this.warned && document.visibilityState === "visible") {
        this.warned = true;
        void import("@/components/ui/notifications")
          .then(({ toast }) => toast.error("Some entries couldn’t refresh. Reports will retry."))
          .catch(() => { this.warned = false; });
      }
    } finally {
      this.reading--;
    }
  }
  subscribe(key: string, notify: () => void) {
    const item = this.items.get(key) ?? { events: new Set<() => void>() };
    item.events.add(notify);
    this.items.set(key, item);
    if (item.events.size === 1) this.queue(key);
    return () => {
      item.events.delete(notify);
      if (!item.events.size) {
        this.items.delete(key);
        this.pending.delete(key);
      }
    };
  }
  invalidate = () => {
    this.generation++;
    for (const key of this.items.keys()) this.queue(key);
  };
  publish = () => {
    this.channel?.postMessage("refresh");
    this.invalidate();
  };
  connect() {
    const visible = () => {
      if (document.visibilityState === "visible") this.invalidate();
    };
    if (typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel("reports-sync");
      this.channel.onmessage = visible;
    }
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    // A routine poll cannot invalidate a still-pending answer. Otherwise
    // a connection slower than the interval never shows the first result.
    // Writes and cross-tab changes must still supersede stale reads.
    const timer = setInterval(() => {
      if (!this.reading) visible();
    }, 8000);
    return () => {
      this.channel?.close();
      clearInterval(timer);
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }
  async submit(kind: "mutation" | "action", call: Call, update?: Update) {
    if (update) {
      this.generation++;
      update(
        {
          getQuery: (ref, args) => this.items.get(id(ref, args))?.data,
          setQuery: (ref, args, value) => this.change(id(ref, args), value),
        },
        call.args,
      );
    }
    try {
      const value = await this.send({ kind, call });
      this.publish();
      return value;
    } catch (error) {
      // Reconcile a possibly committed write or optimistic edit. A canceled
      // action can wait for the usual focus or timer refresh.
      if (kind === "mutation" || update) this.invalidate();
      throw error;
    }
  }
}
const Source = createContext<Reader | null>(null);
export function PrivateProvider({
  children,
  account,
}: {
  children: React.ReactNode;
  account: string;
}) {
  const [source] = useState(() => new Reader(account));
  useEffect(() => source.connect(), [source]);
  return <Source.Provider value={source}>{children}</Source.Provider>;
}
// Refresh after a write made through an authenticated route. Convex subscriptions
// already receive the updated records on installations using the live client.
export function useRefreshReports() {
  const source = useContext(Source);
  return useCallback(() => source?.publish(), [source]);
}
function usePrivateQuery(ref: Ref, args: Args | "skip" = {}) {
  const source = useContext(Source);
  const key = args === "skip" ? "" : id(ref, args);
  const subscribe = useCallback(
    (update: () => void) =>
      source && key ? source.subscribe(key, update) : () => {},
    [source, key],
  );
  return useSyncExternalStore(
    subscribe,
    () => source?.items.get(key)?.data,
    () => undefined,
  );
}
function useCommand(ref: Ref, kind: "action" | "mutation") {
  const source = useContext(Source);
  const name = getFunctionName(ref);
  return useMemo(() => {
    const execute =
      (update?: Update) =>
      (args: Args = {}) => {
        if (!source) throw Error("Open a signed-in workspace first");
        return source.submit(kind, { name, args }, update);
      };
    return Object.assign(execute(), { withOptimisticUpdate: execute });
  }, [name, source, kind]);
}
function usePrivateMutation(ref: Ref) {
  return useCommand(ref, "mutation");
}
function usePrivateAction(ref: Ref) {
  return useCommand(ref, "action");
}
function usePrivateAuth() {
  const source = useContext(Source);
  return { isLoading: false, isAuthenticated: !!source };
}

// One build-time choice for the entire client keeps the hook order stable.
const local = process.env.NEXT_PUBLIC_REPORTS_BACKEND === "private";
export const useQuery = local
  ? (usePrivateQuery as typeof liveQuery)
  : liveQuery;
export const useMutation = local
  ? (usePrivateMutation as unknown as typeof liveMutation)
  : liveMutation;
export const useAction = local
  ? (usePrivateAction as unknown as typeof liveAction)
  : liveAction;
export const useConvexAuth = local
  ? (usePrivateAuth as typeof liveAuth)
  : liveAuth;

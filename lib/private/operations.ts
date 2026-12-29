import { findRecords, type Matches } from "../find";
import { createHash } from "node:crypto";
import { getFunctionName, type FunctionReference, type FunctionArgs, type FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";
import { after } from "next/server";
import { readHistory, type ActivityPage } from "../progress";
import { allowed, modules } from "./functions";
import type { Identity } from "./identity";
import { type Records, type Rule, mutate, query, valid } from "./records";

export type Call = { name: string; args: Record<string, unknown> };
type Kind = "query" | "mutation" | "action";
type Ref = FunctionReference<Kind, "public" | "internal">;
type Operation = {
  isPublic?: boolean;
  isInternal?: boolean;
  isQuery?: boolean;
  isMutation?: boolean;
  isAction?: boolean;
  exportArgs: () => string;
  _handler: (ctx: unknown, args: unknown) => Promise<unknown> | unknown;
};

// Adapt only registered functions of the requested kind. The table and
// argument validators come from exactly the schema used by Convex.
function resolve(name: string, kind: Kind, trusted = false) {
  const [mod, key, extra] = name.split(":");
  const source = Object.hasOwn(modules, mod)
    ? modules[mod as keyof typeof modules]
    : undefined;
  if (!source || !key || extra !== undefined || !Object.hasOwn(source, key))
    throw Error("Unknown operation");
  const fn = (source as unknown as Record<string, Operation>)[key];
  const kindMatches =
    kind === "query"
      ? fn.isQuery
      : kind === "mutation"
        ? fn.isMutation
        : fn.isAction;
  if (!kindMatches || (!trusted && (!fn.isPublic || !allowed.has(name))))
    throw Error("Operation unavailable");
  return fn;
}

async function invoke(
  records: Records,
  subject: string,
  call: Call,
  kind: Kind,
  jobs: Call[],
  trusted = false,
) {
  const fn = resolve(call.name, kind, trusted);
  const admin = [
    "users:adminUpdateRole",
    "users:adminUpdatePlan",
    "users:listAll",
  ].includes(call.name);
  const { db, verify, owner } = records.scoped(
    subject,
    kind === "mutation",
    admin,
  );
  const args = JSON.parse(JSON.stringify(call.args));
  if (!valid(JSON.parse(fn.exportArgs()) as Rule, args, verify))
    throw Error("Invalid operation input");
  if (call.name === "users:adminUpdateRole" && args.role === "admin") {
    if (owner.role !== "admin") throw Error("Unauthorized");
    const target = await db.get("users", args.targetUserId);
    const { verifiedAccount } = await import("./identity");
    if (typeof target?.authId !== "string" || typeof target.email !== "string" ||
        !await verifiedAccount(target.authId, target.email))
      throw Error("Verified account required");
  }
  const auth = {
    getUserIdentity: async () => ({
      subject,
      tokenIdentifier: subject,
      email: owner.email,
      name: owner.name,
    }),
  };
  if (kind === "action") {
    const child =
      (nextKind: Kind) =>
      (ref: Ref, args: Call["args"] = {}) =>
        run(subject, { name: getFunctionName(ref), args }, nextKind, true);
    const vectorSearch = async (
      table: string,
      index: string,
      { vector, limit = 10 }: { vector: number[]; limit: number },
    ) => {
      if (
        !["dailyReports", "weeklyReports"].includes(table) ||
        index !== "by_embedding"
      )
        throw Error("Unknown index");
      const docs = await db.query(table).collect();
      const norm = (v: number[]) =>
        Math.sqrt(v.reduce((sum, value) => sum + value * value, 0)) || 1;
      const target = norm(vector);
      return docs
        .flatMap((d) => {
          const a = d.embedding;
          if (!Array.isArray(a) || a.length !== vector.length) return [];
          return [
            {
              _id: d._id,
              _score:
                vector.reduce((total, n, i) => total + n * a[i], 0) /
                (target * norm(a)),
            },
          ];
        })
        .sort((a, b) => b._score - a._score)
        .slice(0, limit);
    };
    return fn._handler(
      {
        auth,
        runQuery: child("query"),
        runMutation: child("mutation"),
        runAction: child("action"),
        vectorSearch,
      },
      args,
    );
  }
  const scheduler = {
    runAfter: async (ms: number, ref: Ref, args: Call["args"]) => {
      if (kind !== "mutation" || ms !== 0)
        throw Error("Unsupported deferred operation");
      jobs.push({ name: getFunctionName(ref), args });
    },
  };
  return fn._handler({ auth, db, scheduler }, args);
}

function schedule(subject: string, jobs: Call[]) {
  if (!jobs.length || !process.env.OPENAI_API_KEY) return;
  // Optional AI work only starts after the source report has been saved.
  after(async () => {
    for (const job of jobs) {
      try {
        await run(subject, job, "action", true);
      } catch {
        console.warn("A report was saved without its optional analysis.");
      }
    }
  });
}
async function run(
  subject: string,
  call: Call,
  kind: Kind,
  trusted = false,
): Promise<unknown> {
  if (kind !== "mutation")
    return query((records) =>
      invoke(records, subject, call, kind, [], trusted),
    );
  const { result, jobs } = await mutate(async (records) => {
    const jobs: Call[] = [];
    const result = await invoke(records, subject, call, kind, jobs, trusted);
    return { result, jobs };
  });
  schedule(subject, jobs);
  return result;
}
export function lookup(person: Identity) {
  return mutate((records) => records.ensure(person));
}
export function queries(subject: string, calls: Call[]) {
  return query((records) =>
    Promise.all(
      calls.map((call) => invoke(records, subject, call, "query", [])),
    ),
  );
}
// All windows share one consistent snapshot of this account. This operation
// is server-only, so clients cannot select another user's progress by ID.
export function activityHistory(subject: string, userId: string, today: string) {
  return query(records => readHistory(today, async through => {
    const args = { userId, through };
    return await invoke(records, subject, { name: "analytics:activity", args }, "query", [], true) as ActivityPage;
  }));
}
export function searchHistory(subject:string,userId:string,today:string,text:string) {
  return query(records => findRecords(today, async(through,first) => {
    const args={userId,text,through,first};
    return await invoke(records,subject,{name:"reports:findEntries",args},"query",[],true) as Matches;
  }));
}
export function write(
  subject: string,
  call: Call,
  kind: "mutation" | "action",
) {
  return run(subject, call, kind);
}

// These operations are used by authenticated server endpoints only. They
// never appear on the general-purpose list exposed to the browser.
type ToolAction = typeof api.integrations;

export async function providerAction<K extends "begin" | "complete" | "projects">(
  subject: string,
  action: K,
  args: FunctionArgs<ToolAction[K]>,
) {
  const name = "integrations:" + action;
  return (await run(subject, { name, args }, "action", true)) as FunctionReturnType<ToolAction[K]>;
}

export async function connection<T>(
  subject: string,
  action: "issue" | "revoke",
  args: Call["args"],
) {
  return (await run(
    subject,
    { name: "agentKeys:" + action, args },
    "mutation",
    true,
  )) as T;
}
export async function agentRequest(token: string, data?: unknown) {
  const digest = createHash("sha256").update(token).digest("hex");
  const body = data === undefined ? undefined : JSON.stringify(data);
  const { subject, out, jobs } = await mutate(async (records) => {
    const subject = records.agentOwner(digest);
    const jobs: Call[] = [];
    if (!subject) return { subject, out: { status: 401, data: null }, jobs };
    const out = (await invoke(
      records,
      subject,
      { name: "agentKeys:invoke", args: { digest, body } },
      "mutation",
      jobs,
      true,
    )) as { status: number; data: unknown };
    return { subject, jobs, out };
  });
  if (subject) schedule(subject, jobs);
  return Response.json(out.data, {
    status: out.status,
    headers: { "Cache-Control": "no-store" },
  });
}

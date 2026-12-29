import { DatabaseSync } from "node:sqlite";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getSessionCookie } from "better-auth/cookies";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { sendSignInCode } from "../../convex/delivery";
import { verification, signInMethod } from "../../convex/login";
import { beforeAccount, passwordOptions } from "./password";
import { Conflict, exclusive, required, save } from "./storage";

export type Identity = {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  hasPassword?: boolean;
};

type Sender = typeof sendSignInCode;
function options(database: DatabaseSync, sender?: Sender) {
  const origin = new URL(process.env.SITE_URL!).origin;
  const secret = process.env.BETTER_AUTH_SECRET;
  if (
    !secret ||
    secret.length < 32 ||
    (process.env.VERCEL && origin !== "https://www.reports.quest")
  )
    throw Error("Invalid Reports identity settings");
  return {
    appName: "Reports",
    secret,
    baseURL: origin,
    trustedOrigins: [origin],
    database,
    emailAndPassword: passwordOptions,
    hooks: { before: beforeAccount },
    rateLimit: {
      enabled: true,
      storage: "database" as const,
      window: 60,
      max: 100,
      customRules: {
        "/get-session": false as const,
        "/sign-in/email": { window: 60, max: 8 },
        "/sign-up/email": { window: 60, max: 4 },
      },
    },
    plugins: [verification(sender)],
    telemetry: { enabled: false },
    logger: { disabled: true },
  };
}

type Instance = ReturnType<typeof create>;
function create(db: DatabaseSync, sender?: Sender) {
  return betterAuth(options(db, sender));
}

// Each operation gets an independent SQLite connection. Only return a changed
// cookie or a redirect after the corresponding conditional save has succeeded.
async function database<T>(
  source: Buffer | undefined,
  run: (db: DatabaseSync) => Promise<T>,
) {
  const path = await mkdtemp(join(tmpdir(), "reports-"));
  const file = join(path, "accounts.db");
  try {
    await writeFile(file, source ?? Buffer.alloc(0), {
      flag: "wx",
      mode: 0o600,
    });
    const db = new DatabaseSync(file, { allowExtension: false });
    let result: T;
    try {
      db.exec(
        "PRAGMA temp_store=MEMORY; PRAGMA journal_mode=DELETE; PRAGMA foreign_keys=ON;",
      );
      result = await run(db);
    } finally {
      db.close();
    }
    return { result, bytes: await readFile(file) };
  } finally {
    await rm(path, { recursive: true, force: true });
  }
}

// This is only invoked by the operator's offline import script. Existing
// verified addresses are provisioned before accepting the first session.
export async function prepareAccounts(
  users: { email: string; name: string }[],
) {
  return database(undefined, async (db) => {
    await (await getMigrations(options(db))).runMigrations();
    const adapter = (await create(db).$context).internalAdapter;
    const ids: string[] = [];
    for (const { email, name } of users) {
      const user = await adapter.createUser(
        { email, name, emailVerified: true },
        { method: "admin" },
      );
      if (!user.emailVerified || user.email !== email)
        throw Error("Account provisioning mismatch");
      ids.push(user.id);
    }
    return ids;
  });
}

export async function inspectAccounts(buffer: Buffer) {
  return (
    await database(
      buffer,
      async (db) =>
        db
          .prepare("SELECT id,email,emailVerified FROM user ORDER BY id")
          .all() as Array<{ id: string; email: string; emailVerified: number }>,
    )
  ).result;
}

// Grants must use the verified Better Auth identity attached to this row.
// A new, password-only workspace does not establish control of that inbox.
export async function verifiedAccount(id: string, email: string) {
  const { bytes } = await required("identity");
  return (await database(bytes, async db => !!db
    .prepare("SELECT 1 FROM user WHERE id = ? AND email = ? AND emailVerified = 1")
    .get(id, email.trim().toLowerCase()))).result;
}

async function identity<T>(
  op: (auth: Instance) => Promise<T>,
  sender?: Sender,
) {
  return exclusive("identity", async () => {
    const current = await required("identity");
    const { result, bytes } = await database(current.bytes, (db) =>
      op(create(db, sender)),
    );
    if (!bytes.equals(current.bytes))
      await save("identity", bytes, current.etag);
    return result;
  });
}

export async function getIdentity(headers: Headers): Promise<Identity | null> {
  return identity(async (auth) => {
    const session = await auth.api.getSession({
      headers,
      query: { disableCookieCache: true, disableRefresh: true },
    });
    if (!session?.user.email) return null;
    const { id, email, name, emailVerified } = session.user;
    if (emailVerified) return { id, email, name, emailVerified };
    const accounts = await (
      await auth.$context
    ).internalAdapter.findAccounts(id);
    const hasPassword = accounts.some(
      (a) =>
        a.providerId === "credential" &&
        a.accountId === id &&
        a.userId === id &&
        !!a.password,
    );
    return hasPassword
      ? { id, email, name, emailVerified: false, hasPassword }
      : null;
  });
}

export async function accountRoute(req: Request) {
  const method = signInMethod(),
    pathname = new URL(req.url).pathname;
  if (pathname === "/api/auth/get-session" && !getSessionCookie(req.headers))
    return Response.json(null, { headers: { "Cache-Control": "no-store" } });
  const allowed = new Set([
    "GET /api/auth/get-session",
    "POST /api/auth/sign-out",
    "POST /api/auth/sign-in/email",
    "POST /api/auth/sign-up/email",
    "POST /api/auth/change-password",
  ]);
  if (method === "email") {
    allowed.add("POST /api/auth/email-otp/send-verification-otp");
    allowed.add("POST /api/auth/sign-in/email-otp");
  }
  if (!allowed.has(req.method + " " + pathname))
    return new Response(null, { status: 404 });
  if (
    req.method === "POST" &&
    pathname !== "/api/auth/sign-out" &&
    (req.headers.get("origin") !== new URL(process.env.SITE_URL!).origin ||
      !/^application\/json(?:;|$)/i.test(req.headers.get("content-type") || ""))
  )
    return new Response(null, { status: 403 });
  try {
    // Persist the hashed code before sending the email. A failed conditional
    // write must never deliver a code that only existed in a temporary database.
    // Keep the plaintext solely in this request until the provider accepts it.
    const pending: Array<() => Promise<void>> = [];
    const result = await identity(
      (auth) => auth.handler(req),
      async (to, code) => {
        pending.push(() => sendSignInCode(to, code));
      },
    );
    if (result.ok) for (const send of pending) await send();
    result.headers.set("Cache-Control", "private, no-store");
    return result;
  } catch (error) {
    if (!process.env.VERCEL && process.env.REPORTS_LOCAL_DATA)
      console.error(
        "Local account request failed",
        error instanceof Error ? error.name : "unknown",
      );
    return Response.json(
      { message: "Please retry sign-in." },
      { status: error instanceof Conflict ? 409 : 503 },
    );
  }
}

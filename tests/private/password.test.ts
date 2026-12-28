import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { initialize, verifyOriginal } from "../../scripts/private/bootstrap";
import {
  accountRoute,
  getIdentity,
  inspectAccounts,
} from "../../lib/private/identity";
import { lookup, queries } from "../../lib/private/operations";
import { required } from "../../lib/private/storage";

const site = "http://localhost:3141";
const oldEmail = "returning@example.test";
const newEmail = "new@example.test";
const password = () => randomBytes(20).toString("hex");
const original = password(),
  first = password(),
  second = password();
const member = {
  id: "user_Migrated",
  primary_email_address_id: "primary",
  password_enabled: true,
  banned: false,
  locked: false,
  two_factor_enabled: false,
  email_addresses: [
    {
      id: "primary",
      email_address: oldEmail,
      verification: { status: "verified" },
    },
  ],
};
const source = {
  provider: [member],
  tables: {
    users: [
      {
        _id: "savedUser",
        _creationTime: 1,
        clerkId: member.id,
        name: "Avery",
        email: oldEmail,
        onboardingComplete: true,
        createdAt: 1,
      },
    ],
    dailyReports: [
      {
        _id: "savedReport",
        _creationTime: 2,
        date: "2025-12-01",
        userId: "savedUser",
        submittedAt: 3,
        responses: { dayActivity: "A past entry" },
      },
    ],
  },
};
const getReport = {
  name: "reports:getDailyReport",
  args: { userId: "savedUser", date: "2025-12-01" },
};
let location: string;
let subject: string;
let calls = 0,
  checks = 0;
let profile = member;
const realFetch = globalThis.fetch;
const api = "https://api.clerk.com/v1/users/" + member.id;
before(async () => {
  assert(!process.env.VERCEL);
  location = await mkdtemp(join(tmpdir(), "reports-native-"));
  Object.assign(process.env, {
    SITE_URL: site,
    REPORTS_LOCAL_DATA: location,
    REPORTS_STORE_SECRET: password() + password().slice(0, 24),
    BETTER_AUTH_SECRET: password(),
    CLERK_SECRET_KEY: "fictional",
    REPORTS_EMAIL_PROVIDER: "",
    LOCAL_AUTH_MAILBOX: "",
    REPORTS_IDP_ISSUER: "https://example.test",
    REPORTS_IDP_CLIENT_ID: "unused",
    REPORTS_IDP_CLIENT_SECRET: "unused",
  });
  await initialize(source);
  subject = (await inspectAccounts((await required("identity")).bytes))[0].id;
  globalThis.fetch = async (input, init) => {
    calls++;
    assert.equal(init?.redirect, "error");
    assert.equal(init.cache, "no-store");
    assert.equal(
      new Headers(init.headers).get("authorization"),
      "Bearer fictional",
    );
    if (init.method === "GET" && String(input) === api)
      return Response.json(profile);
    assert.equal(init.method, "POST");
    assert.equal(String(input), api + "/verify_password");
    const body = JSON.parse(String(init.body));
    assert.equal(body.honor_lockout, true);
    checks++;
    return body.password === original
      ? Response.json({ verified: true })
      : Response.json({}, { status: 422 });
  };
});
after(async () => {
  globalThis.fetch = realFetch;
  if (location) await rm(location, { recursive: true, force: true });
});

function request(
  path: string,
  body: object = {},
  cookie = "",
  origin = site,
  ip = "192.0.2.1",
) {
  const method = path.startsWith("callback") ? "GET" : "POST";
  return accountRoute(
    new Request(site + "/api/auth/" + path, {
      method,
      headers: {
        origin,
        "content-type": "application/json",
        cookie,
        "x-forwarded-for": ip,
      },
      body: method === "POST" ? JSON.stringify(body) : undefined,
    }),
  );
}
function cookieOf(response: Response) {
  return response.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ");
}
const signedIn = (cookie: string) => getIdentity(new Headers({ cookie }));
const login = (email: string, password: string) =>
  request("sign-in/email", { email, password });

test("hosted, callback and unconfigured mail routes are closed", async () => {
  for (const endpoint of [
    "sign-in/social",
    "sign-in/oauth2",
    "callback/reports",
    "email-otp/send-verification-otp",
    "sign-in/email-otp",
  ]) {
    const response = await request(endpoint, { provider: "reports" });
    assert.equal(response.status, 404);
    assert.equal(response.headers.get("location"), null);
  }
  const denied = await request(
    "sign-in/email",
    { email: oldEmail, password: original },
    "",
    "https://example.test",
  );
  assert.equal(denied.status, 403);
  assert.equal(calls, 0);
});

test("sign-up cannot claim a migrated address, even with different case", async () => {
  const result = await request("sign-up/email", {
    name: "Changed",
    email: oldEmail.toUpperCase(),
    password: first,
  });
  assert.equal(result.status, 422);
  assert.equal(cookieOf(result), "");
  assert.equal(calls, 0);
  assert.equal((await verifyOriginal(source)).accounts, 1);
});

test("password-only accounts are isolated and the address remains unverified", async () => {
  const result = await request("sign-up/email", {
    name: "Sam",
    email: newEmail,
    password: first,
  });
  assert.equal(result.status, 200);
  const cookie = cookieOf(result);
  const owner = await signedIn(cookie);
  assert.ok(
    owner && owner.id !== subject && !owner.emailVerified && owner.hasPassword,
  );
  const profile = await lookup(owner);
  assert.equal(profile.authId, owner.id);
  assert.equal(profile.clerkId, undefined);
  assert.equal(profile.role, undefined);
  assert.deepEqual(
    await queries(owner.id, [
      { ...getReport, args: { ...getReport.args, userId: profile._id } },
    ]),
    [null],
  );
  await assert.rejects(queries(owner.id, [getReport]));
  await assert.rejects(lookup({ ...owner, id: subject, email: oldEmail }));
  assert.equal((await request("sign-out", {}, cookie)).status, 200);
  assert.equal(await signedIn(cookie), null);
  assert.equal((await login(newEmail, password())).status, 401);
  assert.equal((await login(newEmail, first)).status, 200);
  assert.equal(calls, 0);
});

test("an inactive, changed or protected legacy identity cannot be claimed by password", async () => {
  const cases = [
    { banned: true },
    { locked: true },
    { two_factor_enabled: true },
    { password_enabled: false },
    {
      email_addresses: [
        { ...member.email_addresses[0], email_address: newEmail },
      ],
    },
    {
      email_addresses: [
        { ...member.email_addresses[0], verification: { status: "pending" } },
      ],
    },
  ];
  for (const [i, change] of cases.entries()) {
    profile = { ...member, ...change };
    const denied = await request(
      "sign-in/email",
      { email: oldEmail, password: original },
      "",
      site,
      "192.0.2." + (i + 2),
    );
    assert.equal(denied.status, 401);
    assert.equal(cookieOf(denied), "");
  }
  profile = member;
  assert.equal(checks, 0);
});

test("first successful login retains the old report and future logins only use Better Auth", async () => {
  const denied = await login(oldEmail, password());
  assert.equal(denied.status, 401);
  assert.equal(cookieOf(denied), "");
  assert.equal(checks, 1);
  const migrated = await login(oldEmail.toUpperCase(), original);
  assert.equal(migrated.status, 200);
  assert.equal(migrated.headers.get("location"), null);
  assert.equal(checks, 2);
  const before = calls;
  const cookie = cookieOf(migrated);
  const owner = await signedIn(cookie);
  assert.ok(owner?.emailVerified && owner.id === subject);
  assert.equal((await lookup(owner))._id, "savedUser");
  assert.deepEqual(
    await queries(owner.id, [getReport]),
    source.tables.dailyReports,
  );
  const change = await request(
    "change-password",
    {
      currentPassword: original,
      newPassword: second,
      revokeOtherSessions: true,
    },
    cookie,
  );
  assert.equal(change.status, 200);
  assert.equal(await signedIn(cookie), null);
  assert.equal((await login(oldEmail, original)).status, 401);
  const current = await login(oldEmail, second);
  assert.equal(current.status, 200);
  assert.equal((await signedIn(cookieOf(current)))?.id, subject);
  assert.equal(calls, before);
  assert.equal((await verifyOriginal(source)).rows, 2);
});

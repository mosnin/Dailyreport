// Preload only for tests/private/provider.py. All external calls are stubbed.
import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";
import { join } from "node:path";

const { LOCAL_TEST_ADDRESS: email, LOCAL_TEST_PASSWORD: password, REPORTS_LOCAL_DATA: dir } = process.env;
assert(!process.env.VERCEL && process.env.SITE_URL === "http://localhost:3026");
assert(process.env.CLERK_SECRET_KEY === "local-fixture-only" && password?.length === 48);
const key = /^fixture-([a-f0-9]{20})@example\.test$/.exec(email)?.[1];
assert(key && dir);
const user = {
  id: "user_" + key, banned: false, locked: false, password_enabled: true,
  two_factor_enabled: false, primary_email_address_id: "mail",
  email_addresses: [{ id: "mail", email_address: email, verification: { status: "verified" } }],
};
const api = "https://api.clerk.com/v1/users/" + user.id;
const original = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  if (["127.0.0.1", "localhost"].includes(new URL(request.url).hostname)) return original(request);
  assert.equal(request.headers.get("authorization"), "Bearer local-fixture-only");
  if (request.method === "GET" && request.url === api) return Response.json(user);
  assert(request.url === api + "/verify_password" && request.method === "POST");
  const body = await request.json();
  assert.equal(body.honor_lockout, true);
  appendFileSync(join(dir, "checks"), "checked\n", { mode: 0o600 });
  return body.password === password ? Response.json({ verified: true }) : Response.json({}, { status: 422 });
};

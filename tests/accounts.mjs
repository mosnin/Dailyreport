import assert from "node:assert/strict";
import { test } from "node:test";
import { verifiedAccounts } from "../scripts/migrate-accounts.mjs";
import { destination } from "../lib/destination.ts";

const user = {
  id: "user_ABC", primary_email_address_id: "primary",
  email_addresses: [
    { id: "secondary", email_address: "other@example.test", verification: { status: "verified" } },
    { id: "primary", email_address: " Learner@Example.test ", verification: { status: "verified" } },
  ],
  private_metadata: { note: "excluded" },
};

test("the migration only imports active, verified primary accounts and strips extra fields", () => {
  assert.deepEqual(verifiedAccounts([
    user,
    { ...user, id: "user_2", locked: true },
    { ...user, id: "user_3", deleted: true },
    { ...user, id: "user_4", banned: true },
    { ...user, id: "user_5", primary_email_address_id: "absent" },
    { ...user, id: "user_6", email_addresses: [{ ...user.email_addresses[1], verification: { status: "unverified" } }] },
  ]), { accounts: [{ clerkId: "user_ABC", email: "learner@example.test" }], excluded: 5 });
});
test("conflicting, malformed and ambiguous exports stop before sending any data", () => {
  for (const input of [
    [user, user], [user, { ...user, id: "user_different" }], [{}], null, [],
    [{ ...user, email_addresses: [...user.email_addresses, user.email_addresses[1]] }],
    [{ ...user, email_addresses: [{ ...user.email_addresses[1], email_address: "invalid" }] }],
  ]) assert.throws(() => verifiedAccounts(input));
});
test("sign-in preserves report dates and graph links and rejects non-local or looping destinations", () => {
  for (const route of ["/reports/daily?date=2026-01-26", "/learn?field=some-id#tree", "/agents", "/today", "/settings"]) {
    assert.equal(destination(route), route);
  }
  for (const route of [
    null, undefined, {}, ["//elsewhere.example"], "//elsewhere.example", "https://elsewhere.example",
    "///www.reports.quest", "/\\elsewhere.example", "/%2f%2felsewhere.example", "/\n/today",
    "/reports/../api/auth", "/api", "/mcp", "/sign-in", "/signup?a=b", "/_next/image", "/login", "/sign-up/existing",
  ]) assert.equal(destination(route), "/today");
});

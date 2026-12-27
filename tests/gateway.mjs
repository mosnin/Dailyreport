import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash, generateKeyPairSync } from "node:crypto";
import { jwtVerify } from "jose";
import { learningRequest, learnOrigin } from "../lib/applied.ts";

const digest = (value) => createHash("sha256").update(value).digest("hex");

test("Reports forwards a body-bound pseudonymous account and no browser credentials", async (t) => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const prior = process.env.APPLIED_ISSUER_KEY;
  process.env.APPLIED_ISSUER_KEY = privateKey.export({ format: "der", type: "pkcs8" }).toString("base64");
  t.after(() => {
    if (prior) process.env.APPLIED_ISSUER_KEY = prior;
    else delete process.env.APPLIED_ISSUER_KEY;
  });
  const transport = t.mock.method(globalThis, "fetch", async () => Response.json({ ok: true }));
  const request = { name: "get_workspace", args: {} };
  await learningRequest("test-user", "workspace", request);
  await learningRequest("different-user", "summary");
  const recipients = [];
  for (const call of transport.mock.calls) {
    const [url, init] = call.arguments;
    assert.equal(url, learnOrigin + "/api/reports");
    assert.equal(init.method, "POST");
    assert.equal(init.cache, "no-store");
    assert.equal(init.redirect, "error");
    assert.deepEqual(Object.keys(init.headers).sort(), ["Authorization", "Content-Type"]);
    const { payload } = await jwtVerify(init.headers.Authorization.slice(7), publicKey, {
      algorithms: ["EdDSA"],
      issuer: "reports.quest",
      audience: "applied-iq",
    });
    assert.equal(payload.exp - payload.iat, 30);
    assert.ok(payload.jti);
    assert.equal(payload.body, digest(init.body));
    assert.doesNotMatch(JSON.stringify(payload) + init.body, /test-user|different-user/);
    recipients.push(payload.sub);
  }
  assert.notEqual(recipients[0], recipients[1]);
  assert.equal(recipients[0], digest("reports.quest/learn/test-user"));
  assert.deepEqual(JSON.parse(transport.mock.calls[0].arguments[1].body), {
    resource: "workspace",
    data: request,
  });
});
test("The education client ships inside the application", async () => {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, ["scripts/sync-university.mjs", "--verify"]);
});
test("Unavailable signing configuration cannot forward a request", async (t) => {
  const key = process.env.APPLIED_ISSUER_KEY;
  delete process.env.APPLIED_ISSUER_KEY;
  t.after(() => {
    if (key) process.env.APPLIED_ISSUER_KEY = key;
  });
  const transport = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  await assert.rejects(learningRequest("test", "workspace"));
  assert.equal(transport.mock.calls.length, 0);
});

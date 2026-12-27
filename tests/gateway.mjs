import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash, generateKeyPairSync } from "node:crypto";
import { jwtVerify } from "jose";
import { learningRequest, learnPage, learnOrigin } from "../lib/applied.ts";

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
test("Learn and its public sample fetch separate HTML documents without cookies", async (t) => {
  const transport = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("<html></html>", { headers: { "content-type": "text/html" } }),
  );
  for (const sample of [true, false]) {
    const res = await learnPage(sample);
    const [url, init] = transport.mock.calls.at(-1).arguments;
    assert.equal(url, learnOrigin + (sample ? "/sample" : "/learn"));
    assert.equal(init.headers, undefined);
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.equal(res.status, 200);
  }
});
test("When the service is unavailable, Learn links back to Reports", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  const res = await learnPage(false);
  assert.equal(res.status, 503);
  assert.match(await res.text(), /href="\/today"/);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { name, provision } from "../scripts/mail/loops.mjs";

function account(options = {}) {
  const calls = [];
  let published = !!options.existing;
  let draft = {
    id: "msg1",
    transactionalId: "tx1",
    contentRevisionId: "r1",
    lmx: "<Paragraph>{data.otpCode}</Paragraph>",
  };
  const resource = () => ({
    id: "tx1",
    name,
    draftEmailMessageId: published ? null : "msg1",
    publishedEmailMessageId: published ? "msg1" : null,
    dataVariables: published ? ["otpCode"] : [],
  });
  const config = {
    key: "offline-only",
    create: true,
    transport: async (url, init) => {
      const u = new URL(url);
      assert.equal(u.origin, "https://app.loops.so");
      assert.equal(init.redirect, "error");
      assert.equal(init.headers.Authorization, "Bearer offline-only");
      const path = init.method + " " + u.pathname.replace("/api/v1/", "");
      const body = init.body ? JSON.parse(init.body) : undefined;
      calls.push({ path, body });
      switch (path) {
        case "GET transactional-emails": {
          assert.equal(u.searchParams.get("perPage"), "50");
          if (!u.searchParams.has("cursor"))
            return Response.json({
              data: [],
              pagination: { nextCursor: "page2" },
            });
          assert.equal(u.searchParams.get("cursor"), "page2");
          return Response.json({
            data: options.existing || options.draft ? [resource()] : [],
            pagination: { nextCursor: null },
          });
        }
        case "POST transactional-emails":
          assert.deepEqual(body, { name });
          return Response.json({
            ...resource(),
            draftEmailMessageContentRevisionId: "r0",
          });
        case "GET transactional-emails/tx1":
          return Response.json(resource());
        case "POST email-messages/msg1":
          assert.equal(body.expectedRevisionId, "r0");
          assert.equal(body.fromEmail, "signin");
          assert.deepEqual(body.lmx.match(/\{data\.[a-z]+\}/gi), [
            "{data.otpCode}",
          ]);
          draft = { ...draft, ...body };
          return Response.json(draft);
        case "GET email-messages/msg1":
          return Response.json({ ...draft, ...options.returned });
        case "POST email-messages/msg1/render":
          return Response.json({
            html:
              "<p>" +
              (options.missing ? "" : body.dataVariables.otpCode) +
              "</p>",
          });
        case "POST transactional-emails/tx1/publish":
          published = true;
          return Response.json(resource());
        case "POST transactional":
          assert(published);
          assert.equal(body.email, "reports-verification@example.com");
          assert.equal(body.addToAudience, false);
          assert.equal(body.transactionalId, "tx1");
          if (options.declined)
            return Response.json(
              { message: "PRIVATE-RESPONSE" },
              { status: 403 },
            );
          return Response.json({ success: true, emailId: "simulation" });
        default:
          throw Error("Unexpected Loops API call");
      }
    },
  };
  return { config, calls };
}

test("the setup creates a protected revision, renders it, publishes, then checks a non-delivery address", async () => {
  const { config, calls } = account();
  assert.equal(await provision(config), "tx1");
  assert.deepEqual(
    calls.map((c) => c.path),
    [
      "GET transactional-emails",
      "GET transactional-emails",
      "POST transactional-emails",
      "POST email-messages/msg1",
      "POST email-messages/msg1/render",
      "GET email-messages/msg1",
      "POST transactional-emails/tx1/publish",
      "GET transactional-emails/tx1",
      "GET email-messages/msg1",
      "POST email-messages/msg1/render",
      "POST transactional",
    ],
  );
});
test("known templates are checked without changing them, including those on a later page", async () => {
  for (const id of ["tx1", undefined]) {
    const { config, calls } = account({ existing: true });
    assert.equal(await provision({ ...config, id }), "tx1");
    assert.deepEqual(
      calls.filter((c) => c.path.startsWith("POST ")).map((c) => c.path),
      ["POST email-messages/msg1/render", "POST transactional"],
    );
  }
});
test("stale, incomplete or copied drafts cannot be published or sent", async () => {
  for (const options of [
    { draft: true },
    { missing: true },
    { returned: { contentRevisionId: "r2" } },
    { returned: { ccEmail: "other@example.test" } },
    { returned: { bccEmail: "other@example.test" } },
    { returned: { subject: "{data.otpCode}" } },
  ]) {
    const { config, calls } = account(options);
    await assert.rejects(provision(config));
    assert(
      !calls.some(
        (c) => c.path.includes("/publish") || c.path === "POST transactional",
      ),
    );
  }
});
test("a failed test request reports status without private response data", async () => {
  const { config } = account({ declined: true });
  await assert.rejects(
    provision(config),
    (err) =>
      err.message.includes("403") && !err.message.includes("PRIVATE-RESPONSE"),
  );
});

import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { signInMethod } from "../../convex/login";
import {
  emailReady,
  sendSignInCode,
  sendWeeklyEmail,
} from "../../convex/delivery";
import {
  accountRoute,
  getIdentity,
  prepareAccounts,
} from "../../lib/private/identity";
import { required, save } from "../../lib/private/storage";

const source = globalThis.fetch;
const origin = "http://localhost:3087";
const address = "learner@example.test";
const key = "fictional-mailer-key";
const template = "test_reports_signin";
let folder: string;
let response: () => Response | Promise<Response>;
let requests: Array<{
  url: string;
  headers: Headers;
  body: Record<string, unknown>;
}> = [];
before(async () => {
  assert(!process.env.VERCEL);
  folder = await mkdtemp(join(tmpdir(), "reports-delivery-"));
  Object.assign(process.env, {
    REPORTS_LOCAL_DATA: folder,
    SITE_URL: origin,
    BETTER_AUTH_SECRET: randomBytes(40).toString("hex"),
    REPORTS_STORE_SECRET: randomBytes(32).toString("hex"),
  });
  globalThis.fetch = async (input, init) => {
    assert.equal(init?.method, "POST");
    assert.equal(init.redirect, "error");
    requests.push({
      url: String(input),
      headers: new Headers(init.headers),
      body: JSON.parse(String(init.body)),
    });
    return response();
  };
});
beforeEach(() => {
  requests = [];
  for (const name of Object.keys(process.env)) {
    if (
      /^(REPORTS_EMAIL_PROVIDER|REPORTS_FROM_ADDRESS|REPORTS_IDP_|LOOPS_|SMTP2GO_|POSTMARK_|LOCAL_AUTH_MAILBOX)/.test(
        name,
      )
    )
      delete process.env[name];
  }
  response = () => Response.json({ success: true, emailId: "testing" });
});
after(async () => {
  globalThis.fetch = source;
  if (folder) await rm(folder, { recursive: true, force: true });
});

function loops() {
  Object.assign(process.env, {
    REPORTS_EMAIL_PROVIDER: "loops",
    LOOPS_API_KEY: key,
    LOOPS_OTP_SIGNIN_TRANSACTIONAL_ID: template,
  });
}
function direct(name: "postmark" | "smtp2go") {
  Object.assign(process.env, {
    REPORTS_EMAIL_PROVIDER: name,
    REPORTS_FROM_ADDRESS: "verify@example.test",
    SMTP2GO_API_KEY: key,
    POSTMARK_SERVER_TOKEN: key,
  });
}

test("credentials alone, a missing template or a sandbox token never enable an external sign-in redirect", async () => {
  Object.assign(process.env, {
    LOOPS_API_KEY: key,
    REPORTS_IDP_CLIENT_ID: "fictional-id",
    REPORTS_IDP_CLIENT_SECRET: "fictional",
    REPORTS_IDP_ISSUER: "https://example.test",
  });
  assert.equal(signInMethod(), "unavailable");
  process.env.REPORTS_EMAIL_PROVIDER = "loops";
  assert.equal(signInMethod(), "unavailable");
  loops();
  assert.equal(signInMethod(), "email");
  direct("postmark");
  process.env.POSTMARK_SERVER_TOKEN = "POSTMARK_API_TEST";
  assert.equal(signInMethod(), "unavailable");
  direct("smtp2go");
  process.env.REPORTS_FROM_ADDRESS =
    "bad@example.test\nBcc: other@example.test";
  assert.equal(emailReady(), false);
  assert.equal(requests.length, 0);
});

test("Loops sends six digits only as data, without an audience addition or profile", async () => {
  loops();
  await sendSignInCode(address, "003817");
  assert.equal(requests.length, 1);
  const [{ url, headers, body }] = requests;
  assert.equal(url, "https://app.loops.so/api/v1/transactional");
  assert.equal(headers.get("authorization"), "Bearer " + key);
  assert.deepEqual(body, {
    transactionalId: template,
    email: address,
    addToAudience: false,
    dataVariables: { otpCode: "003817" },
  });
  assert.throws(() => sendSignInCode(address, "wrong"));
  await assert.rejects(
    sendSignInCode("one@example.test,two@example.test", "114279"),
  );
  assert.equal(requests.length, 1);
});

test("a weekly email cannot use the sign-in template or subscribe a recipient", async () => {
  loops();
  const letter = {
    to: address,
    subject: "Review",
    html: "An unrelated private entry",
  };
  const weekly = {
    kind: "digest",
    weekLabel: "January 2",
    reportDays: 4,
  } as const;
  await assert.rejects(sendWeeklyEmail(letter, weekly));
  assert.equal(requests.length, 0);
  process.env.LOOPS_WEEKLY_DIGEST_TRANSACTIONAL_ID = "review";
  await sendWeeklyEmail(letter, weekly);
  assert.deepEqual(requests[0].body, {
    transactionalId: "review",
    email: address,
    addToAudience: false,
    dataVariables: { weekLabel: "January 2", reportDays: 4 },
  });
});

test("a provider refusal never leaks the response or retries via another service", async () => {
  direct("smtp2go");
  loops();
  for (const status of [200, 401, 429, 500]) {
    response = () =>
      Response.json(
        { success: false, message: address + " 111111 " + key },
        { status },
      );
    await assert.rejects(sendSignInCode(address, "111111"), {
      message: "The mail service did not accept the message.",
    });
  }
  assert.equal(requests.length, 4);
  assert(requests.every((r) => r.url.startsWith("https://app.loops.so/")));
});

test("SMTP2GO checks recipient failures on HTTP 200 and keeps codes out of the subject", async () => {
  direct("smtp2go");
  response = () =>
    Response.json({ data: { succeeded: 0, failed: 1, failures: [address] } });
  await assert.rejects(sendSignInCode(address, "091101"));
  response = () =>
    Response.json({ data: { succeeded: 1, failed: 0, failures: [] } });
  await sendSignInCode(address, "091101");
  const { url, body, headers } = requests[1];
  assert.equal(url, "https://api.smtp2go.com/v3/email/send");
  assert.equal(headers.get("X-Smtp2go-Api-Key"), key);
  assert.equal(body.fastaccept, false);
  assert.deepEqual(body.to, [address]);
  assert.equal(body.sender, "Reports <verify@example.test>");
  for (const part of ["html_body", "text_body"])
    assert.match(String(body[part]), /091101/);
  assert.doesNotMatch(String(body.subject), /091101/);
});

test("Postmark selects the transactional stream and disables individual tracking", async () => {
  direct("postmark");
  response = () => Response.json({ ErrorCode: 406 });
  await assert.rejects(sendSignInCode(address, "003815"));
  response = () => Response.json({ ErrorCode: 0 });
  await sendSignInCode(address, "003815");
  const { url, body, headers } = requests[1];
  assert.equal(url, "https://api.postmarkapp.com/email");
  assert.equal(headers.get("X-Postmark-Server-Token"), key);
  assert.equal(body.TrackOpens, false);
  assert.equal(body.TrackLinks, "None");
  assert.equal(body.MessageStream, "outbound");
  assert.equal(body.To, address);
});

function account(path: string, fields: Record<string, string>) {
  return accountRoute(
    new Request(origin + "/api/auth/" + path, {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email: address, ...fields }),
    }),
  );
}
test("Better Auth uses a Loops code once and opens the original verified account", async () => {
  Object.assign(process.env, {
    REPORTS_IDP_CLIENT_ID: "test-provider",
    REPORTS_IDP_CLIENT_SECRET: "fixture-only",
    REPORTS_IDP_ISSUER: "https://id.example.test",
  });
  assert.equal(signInMethod(), "unavailable");
  const existing = await prepareAccounts([
    { email: address, name: "Existing learner" },
  ]);
  await save("identity", existing.bytes, null);
  loops();
  assert.equal(signInMethod(), "email");
  assert.equal(
    (await account("sign-in/social", { provider: "reports" })).status,
    404,
  );
  const beforeDelivery = (await required("identity")).etag;
  let committedAtDelivery = false;
  response = async () => {
    committedAtDelivery = (await required("identity")).etag !== beforeDelivery;
    return Response.json({ success: true, emailId: "test" });
  };
  const result = await account("email-otp/send-verification-otp", {
    type: "sign-in",
  });
  assert.equal(result.status, 200);
  assert(committedAtDelivery);
  assert.equal(requests.length, 1);
  const { otpCode } = requests[0].body.dataVariables as { otpCode: string };
  assert(/^\d{6}$/.test(otpCode));
  assert(!(await result.text()).includes(otpCode));
  const signIn = () => account("sign-in/email-otp", { otp: otpCode });
  const access = await signIn();
  assert.equal(access.status, 200);
  const value = access.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  const user = await getIdentity(new Headers({ cookie: value }));
  assert.equal(user?.id, existing.result[0]);
  assert.equal(user?.emailVerified, true);
  assert.equal((await signIn()).ok, false);
  assert.equal(requests.length, 1);
});

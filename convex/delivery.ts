import { env } from "./_generated/server";

export const loopback = (url: string) =>
  ["localhost", "127.0.0.1"].includes(new URL(url).hostname);

type Letter = { to: string; subject: string; text?: string; html?: string };
type Verification = { kind: "sign-in"; otpCode: string };
type Weekly =
  | { kind: "digest"; weekLabel: string; reportDays: number }
  | { kind: "reminder" };
type Purpose = Verification | Weekly;

const safeAddress = (address: string) =>
  /^[^\s\x00-\x1f\x7f,;<>@]+@[^\s\x00-\x1f\x7f,;<>@]+\.[^\s\x00-\x1f\x7f,;<>@]+$/u.test(
    address,
  );
const clean = (value?: string) => !!value && !/\s/.test(value);

// Local tests have an independent inbox. A hosted deployment never falls
// back to localhost. Production messages never go to the test collector.
function localMailbox() {
  const inbox = env.LOCAL_AUTH_MAILBOX;
  return !process.env.VERCEL &&
    inbox &&
    loopback(inbox) &&
    loopback(env.SITE_URL) &&
    process.env.CONVEX_SITE_URL &&
    loopback(process.env.CONVEX_SITE_URL)
    ? inbox
    : null;
}

function template(kind: Purpose["kind"]) {
  switch (kind) {
    case "sign-in":
      return env.LOOPS_OTP_SIGNIN_TRANSACTIONAL_ID;
    case "digest":
      return env.LOOPS_WEEKLY_DIGEST_TRANSACTIONAL_ID;
    case "reminder":
      return env.LOOPS_WEEKLY_REMINDER_TRANSACTIONAL_ID;
  }
}

// A new key alone cannot take over sign-in. Select one provider after
// verifying delivery and keep each user's message with that provider.
function provider(kind: Purpose["kind"]) {
  const name = env.REPORTS_EMAIL_PROVIDER;
  if (name === "loops") {
    const id = template(kind);
    return clean(env.LOOPS_API_KEY) && id && /^[A-Za-z0-9_-]+$/.test(id)
      ? name
      : null;
  }
  if (!env.REPORTS_FROM_ADDRESS || !safeAddress(env.REPORTS_FROM_ADDRESS))
    return null;
  if (name === "smtp2go" && clean(env.SMTP2GO_API_KEY)) return name;
  if (
    name === "postmark" &&
    clean(env.POSTMARK_SERVER_TOKEN) &&
    env.POSTMARK_SERVER_TOKEN !== "POSTMARK_API_TEST"
  )
    return name;
  return null;
}
export function emailReady() {
  return !!(localMailbox() || provider("sign-in"));
}

function loopsData(purpose: Purpose) {
  switch (purpose.kind) {
    case "sign-in":
      return { otpCode: purpose.otpCode };
    case "digest":
      return { weekLabel: purpose.weekLabel, reportDays: purpose.reportDays };
    case "reminder":
      return {};
  }
}

async function post(
  url: string,
  headers: Record<string, string>,
  data: unknown,
) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...headers,
    },
    body: JSON.stringify(data),
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error("Message declined");
  return response;
}

async function send(letter: Letter, purpose: Purpose) {
  if (!safeAddress(letter.to)) throw Error("Invalid email address");
  const inbox = purpose.kind === "sign-in" && localMailbox();
  if (inbox) {
    await post(inbox, {}, { ...letter, to: [letter.to] });
    return;
  }

  const name = provider(purpose.kind);
  if (!name)
    throw Error(
      "Reports email delivery has not been configured for this message.",
    );
  // Provider errors may include email addresses or codes. Do not return their
  // bodies or request headers to the browser or log them on the server.
  try {
    if (name === "loops") {
      const result = await post(
        "https://app.loops.so/api/v1/transactional",
        { Authorization: "Bearer " + env.LOOPS_API_KEY },
        {
          transactionalId: template(purpose.kind),
          email: letter.to,
          addToAudience: false,
          dataVariables: loopsData(purpose),
        },
      );
      const body = await result.json();
      if (body?.success === true) return;
    } else if (name === "smtp2go") {
      const result = await post(
        "https://api.smtp2go.com/v3/email/send",
        { "X-Smtp2go-Api-Key": env.SMTP2GO_API_KEY! },
        {
          sender: "Reports <" + env.REPORTS_FROM_ADDRESS + ">",
          to: [letter.to],
          subject: letter.subject,
          text_body: letter.text,
          html_body: letter.html,
          fastaccept: false,
        },
      );
      // SMTP2GO may report failed recipients in a successful HTTP response.
      const data = (await result.json())?.data;
      if (data?.succeeded === 1 && data.failed === 0 && !data.failures?.length)
        return;
    } else {
      const result = await post(
        "https://api.postmarkapp.com/email",
        {
          "X-Postmark-Server-Token": env.POSTMARK_SERVER_TOKEN!,
        },
        {
          From: "Reports <" + env.REPORTS_FROM_ADDRESS + ">",
          To: letter.to,
          Subject: letter.subject,
          TextBody: letter.text,
          HtmlBody: letter.html,
          TrackOpens: false,
          TrackLinks: "None",
          MessageStream: "outbound",
        },
      );
      if ((await result.json())?.ErrorCode === 0) return;
    }
  } catch {
    // A retry against a different provider could deliver duplicate sign-in codes.
  }
  throw Error("The mail service did not accept the message.");
}

export function sendSignInCode(to: string, otpCode: string) {
  if (!/^\d{6}$/.test(otpCode)) throw Error("Invalid sign-in code");
  return send(
    {
      to,
      subject: "Your Reports sign-in code",
      text: `Enter ${otpCode} in Reports to sign in. This code expires in 5 minutes. Never share this code. If you didn't request it, ignore this email.`,
      html: `<!doctype html><html lang="en"><body style="margin:0;background:#000;color:#fff;font-family:Arial,sans-serif">
      <main style="max-width:460px;padding:44px 24px;margin:auto">
      <p style="font-size:24px;letter-spacing:-1px"><strong>reports</strong></p>
      <h1 style="font-size:20px;margin:36px 0 12px">Your sign-in code</h1>
      <p style="font-size:16px;line-height:1.6">Enter this code in Reports within 5 minutes.</p>
      <p style="background:#fff;color:#000;font:bold 34px monospace;letter-spacing:5px;text-align:center;padding:20px 8px;border-radius:12px">${otpCode}</p>
      <p style="font-size:14px;line-height:1.6;color:#ccc">Never share this code. If you didn’t request it, ignore this email.</p>
      </main></body></html>`,
    },
    { kind: "sign-in", otpCode },
  );
}
export function sendWeeklyEmail(letter: Letter, purpose: Weekly) {
  return send(letter, purpose);
}

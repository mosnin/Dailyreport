import { env } from "./_generated/server";

export const loopback = (url: string) =>
  ["localhost", "127.0.0.1"].includes(new URL(url).hostname);

type Letter = { to: string; subject: string; text?: string; html?: string };

// The local code collector must never receive hosted or scheduled mail.
function localMailbox() {
  const inbox = env.LOCAL_AUTH_MAILBOX;
  return !process.env.VERCEL && inbox && loopback(inbox) && loopback(env.SITE_URL) &&
    process.env.CONVEX_SITE_URL && loopback(process.env.CONVEX_SITE_URL) ? inbox : null;
}

export function emailReady() {
  return !!(localMailbox() || (env.RESEND_API_KEY && env.RESEND_FROM_ADDRESS) ||
    (env.AGENTMAIL_API_KEY && env.AGENTMAIL_INBOX_ID));
}

export async function deliver(letter: Letter, signIn = false) {
  const message = { ...letter, to: [letter.to] };
  const headers = new Headers({ "Content-Type": "application/json" });
  const local = signIn && localMailbox();
  let endpoint: string;
  let body: string;
  if (local) {
    endpoint = local;
    body = JSON.stringify(message);
  } else if (env.RESEND_API_KEY && env.RESEND_FROM_ADDRESS) {
    endpoint = "https://api.resend.com/emails";
    headers.set("Authorization", "Bearer " + env.RESEND_API_KEY);
    body = JSON.stringify({ ...message, from: env.RESEND_FROM_ADDRESS });
  } else if (env.AGENTMAIL_API_KEY && env.AGENTMAIL_INBOX_ID) {
    endpoint = "https://api.agentmail.to/v0/inboxes/" +
      encodeURIComponent(env.AGENTMAIL_INBOX_ID) + "/messages/send";
    headers.set("Authorization", "Bearer " + env.AGENTMAIL_API_KEY);
    body = JSON.stringify(message);
  } else {
    throw new Error("Configure Reports email delivery.");
  }
  const response = await fetch(endpoint, { method: "POST", headers, body, redirect: "error" });
  if (!response.ok) throw new Error("The mail service did not accept the message.");
}

// Local development only. Never connect to a hosted deployment, deliver real
// mail or write a verification code to disk, stdout or the browser console.
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const host = "127.0.0.1";
const port = 3225;
const address = host + ":" + port;
const read = path => existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : {};
const config = { ...read(".env"), ...read(".env.local"), ...process.env };
if (!config.CONVEX_DEPLOYMENT?.startsWith("anonymous:") || config.CONVEX_DEPLOY_KEY ||
    config.CONVEX_SELF_HOSTED_URL || config.CONVEX_SELF_HOSTED_ADMIN_KEY ||
    ![config.NEXT_PUBLIC_CONVEX_URL, config.NEXT_PUBLIC_CONVEX_SITE_URL].every(
      url => /^http:\/\/(?:localhost|127\.0\.0\.1):[0-9]+$/.test(url ?? "")
    )) {
  console.error("Start an anonymous local Convex deployment in this directory first.");
  process.exit(1);
}

if (process.argv.includes("--setup")) {
  const cli = (...args) => spawnSync(resolve("node_modules/.bin/convex"), ["env", ...args], {
    encoding: "utf8", stdio: ["pipe", "pipe", "pipe"],
    input: args[0] === "set" && args[1] === "BETTER_AUTH_SECRET" ? randomBytes(48).toString("hex") : "",
  });
  const current = cli("list", "--names-only");
  if (current.status !== 0) throw Error("Unable to reach the local Convex deployment.");
  const names = new Set(current.stdout.split(/\s+/));
  if (["REPORTS_EMAIL_PROVIDER", "LOOPS_API_KEY", "POSTMARK_SERVER_TOKEN", "SMTP2GO_API_KEY"].some(name => names.has(name))) throw Error("This deployment already has an email service.");
  for (const [name, value] of [["SITE_URL", "http://localhost:3000"], ["LOCAL_AUTH_MAILBOX", "http://" + address],
    ["BETTER_AUTH_SECRET"]]) {
    if (names.has(name)) {
      if (value && cli("get", name).stdout.trim() !== value)
        throw Error("Existing " + name + " is different. No override made.");
      continue;
    }
    if (cli("set", name, ...(value ? [value] : [])).status !== 0) throw Error("Unable to set local " + name);
  }
  console.log("Local Better Auth settings ready.");
  process.exit(0);
}

const pending = new Map();
const inbox = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.headers.host !== address || req.url !== "/" || req.headers.origin) {
    res.writeHead(403).end();
    return;
  }
  const now = Date.now();
  for (const [email, item] of pending) if (item.expires <= now) pending.delete(email);
  if (req.method === "POST") {
    try {
      let raw = "";
      for await (const part of req) {
        raw += part.toString();
        if (raw.length > 4096) throw Error();
      }
      const { to, text } = JSON.parse(raw);
      const email = to?.[0];
      const code = text?.match(/\b[0-9]{6}\b/)?.[0];
      if (!code || !/^[\w.+-]{1,64}@example\.test$/i.test(email)) throw Error();
      pending.set(email, { code, expires: now + 300000 });
      if (pending.size > 50) pending.delete(pending.keys().next().value);
      res.writeHead(204).end();
    } catch {
      res.writeHead(400).end();
    }
    return;
  }
  if (req.method !== "GET") return res.writeHead(405).end();
  const messages = Array.from(pending, ([email, item]) => email + "    " + item.code);
  res.end(["Reports development inbox", "", ...messages, "",
    "Use an @example.test address in Reports. Refresh this tab for new mail. Codes expire after five minutes.",
  ].join("\n"));
});
inbox.listen(port, host, () => console.log("Local test inbox available at http://" + address));

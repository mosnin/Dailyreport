// Run this on a trusted operator machine. Input is a private JSON array of
// provider users on stdin. Only verified primary IDs and addresses reach Convex.
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

export function verifiedAccounts(users) {
  if (!Array.isArray(users) || users.length === 0) throw new Error("Expected a nonempty array of provider users.");
  const accounts = [];
  const ids = new Set();
  const addresses = new Set();
  let excluded = 0;
  for (const user of users) {
    if (!user || typeof user.id !== "string" || !/^user_[a-zA-Z0-9]+$/.test(user.id) ||
        !Array.isArray(user.email_addresses)) throw new Error("Invalid provider user record.");
    if (ids.has(user.id)) throw new Error("Duplicate user ID. Check the provider export.");
    ids.add(user.id);
    const primary = user.email_addresses.filter(e => e?.id && e.id === user.primary_email_address_id);
    if (primary.length > 1) throw new Error("Multiple primary email records.");
    if (user.banned || user.locked || user.deleted || primary[0]?.verification?.status !== "verified") {
      excluded++;
      continue;
    }
    const address = primary[0].email_address;
    const email = typeof address === "string" ? address.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^@\s]+@[^@\s]+$/.test(email)) throw new Error("Invalid email on a verified primary record.");
    if (addresses.has(email)) throw new Error("Duplicate verified email. Reconcile the accounts first.");
    addresses.add(email);
    accounts.push({ email, clerkId: user.id });
  }
  return { accounts, excluded };
}

function run() {
  const args = process.argv.slice(2);
  if (args.some(arg => !["--apply", "--prod", "--status", "--provision"].includes(arg)) ||
      (args.includes("--status") && args.includes("--apply")) ||
      (args.includes("--provision") && !args.includes("--apply")))
    throw new Error("Use --apply [--provision] or --status and optionally --prod. The default is a local dry run.");
  const production = args.includes("--prod");
  const target = production ? ["--prod"] : [];
  const convex = (...args) => {
    const proc = spawnSync(resolve("node_modules/.bin/convex"), [...args, ...target], {
      encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    });
    // The CLI may include values from a conflicting import in its diagnostics.
    if (proc.status !== 0) throw new Error("Convex " + args[0] + " failed. Review the deployment, import buffer and conflicts privately.");
    return proc.stdout;
  };
  const invoke = (name, args) => {
    const raw = convex("run", "users:" + name, JSON.stringify(args));
    try { return JSON.parse(raw); } catch { throw new Error("Unexpected Convex response."); }
  };
  if (!args.includes("--status")) {
    let data;
    try { data = JSON.parse(readFileSync(0, "utf8")); } catch { throw new Error("Supply a provider JSON array on stdin."); }
    const { accounts, excluded } = verifiedAccounts(data);
    console.log(`Verified primary addresses ${accounts.length}. Excluded records ${excluded}.`);
    if (!args.includes("--apply")) return console.log("Dry run complete. No data sent.");
    if (!accounts.length) throw new Error("Nothing to import.");
    const folder = mkdtempSync(join(tmpdir(), "reports-"));
    try {
      const path = join(folder, "verified.jsonl");
      writeFileSync(path, accounts.map(a => JSON.stringify(a)).join("\n") + "\n", { mode: 0o600 });
      convex("import", "--append", "--table", "accountImport", path);
    } finally {
      rmSync(folder, { force: true, recursive: true });
    }
    let total = 0;
    for (;;) {
      const { staged, processed } = invoke("stageLegacyAccounts", {});
      total += staged;
      if (processed < 100) break;
    }
    console.log(`Staged ${total} new links on the ${production ? "production" : "development"} deployment.`);
  }
  if (args.includes("--provision")) {
    let total = 0;
    for (;;) {
      const { provisioned } = invoke("provisionLegacyAccounts", {});
      total += provisioned;
      if (provisioned < 25) break;
    }
    console.log(`Provisioned ${total} verified Better Auth accounts. No sessions issued.`);
  }
  let linked = 0, pending = 0, missing = 0, cursor = null;
  do {
    const page = invoke("migrationStatus", { cursor });
    linked += page.linked;
    pending += page.pending;
    missing += page.missing;
    cursor = page.cursor;
  } while (cursor);
  console.log(`Legacy profiles linked ${linked}, reserved ${pending}, without a verified match ${missing}.`);
  if (missing) process.exitCode = 2;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try { run(); }
  catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

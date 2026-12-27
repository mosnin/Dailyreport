// Offline operator import. Never accept a user ID from the browser to link an
// account. Do not publish the provider export, plaintext snapshot or secrets.
import { isDeepStrictEqual } from "node:util";
import { prepareAccounts, inspectAccounts } from "../../lib/private/identity";
import { Records, type Tables, type Updates } from "../../lib/private/records";
import { digest, read, required, save } from "../../lib/private/storage";
import { verifiedAccounts } from "../migrate-accounts.mjs";

export type Source = { tables: Tables; provider: unknown[] };
function checked({ tables, provider }: Source) {
  const users = tables.users ?? [];
  const verified = provider.length
    ? verifiedAccounts(provider)
    : { accounts: [], excluded: 0 };
  const matches = new Map<string, string>(
    verified.accounts.map((a) => [a.clerkId, a.email]),
  );
  if (
    verified.excluded ||
    matches.size !== users.length ||
    users.length !== new Set(users.map((r) => r.clerkId)).size
  )
    throw Error("Reconcile identity records before importing");
  const ids = new Set(users.map((r) => r._id));
  for (const [table, rows] of Object.entries(tables)) {
    if (
      !Array.isArray(rows) ||
      rows.some((r) => !ids.has(table === "users" ? r._id : String(r.userId)))
    )
      throw Error("Check ownership in " + table);
    if (
      ["accountLinks", "accountImport", "agentKeys"].includes(table) &&
      rows.length
    )
      throw Error("Unexpected pending links or grants");
  }
  return users.map((row) => {
    const email = matches.get(String(row.clerkId));
    if (
      !email ||
      email !== String(row.email).trim().toLowerCase() ||
      row.authId
    )
      throw Error("Unverified legacy account");
    return {
      email,
      name:
        typeof row.name === "string" && row.name.trim()
          ? row.name.trim()
          : email.split("@")[0],
    };
  });
}
export async function verifyOriginal(source: Source) {
  const users = checked(source);
  const identities = await inspectAccounts((await required("identity")).bytes);
  const original = await required("original");
  const updates: Updates = JSON.parse(
    (await required("updates")).bytes.toString(),
  );
  if (updates.seed !== digest(original.bytes))
    throw Error("Origin does not match update journal");
  const data: Tables = JSON.parse(original.bytes.toString());
  const records = new Records(data, updates);
  const base = new Records(data, { ...updates, changes: [] }).all();
  const associated = new Set<string>();
  for (const [i, profile] of (base.users ?? []).entries()) {
    const id = String(profile.authId);
    const identity = identities.find((u) => u.id === id);
    if (
      !identity ||
      identity.emailVerified !== 1 ||
      identity.email !== users[i].email ||
      records.profile(id)?._id !== profile._id
    )
      throw Error("Missing account link");
    associated.add(id);
    delete profile.authId;
  }
  const populated = (tables: Tables) =>
    Object.fromEntries(
      Object.entries(tables).filter(([, rows]) => rows.length),
    );
  if (
    associated.size !== users.length ||
    !isDeepStrictEqual(populated(base), populated(source.tables))
  )
    throw Error("At least one record has changed");
  return {
    accounts: associated.size,
    rows: Object.values(data).reduce((n, t) => n + t.length, 0),
    revision: updates.revision,
  };
}
export async function initialize(source: Source) {
  const users = checked(source);
  if (!users.length && !process.env.REPORTS_LOCAL_DATA)
    throw Error("Empty production source refused");
  const existing = await read("identity");
  if (!existing) {
    const { bytes } = await prepareAccounts(users);
    await save("identity", bytes, null);
  }
  const accounts = await inspectAccounts((await required("identity")).bytes);
  if (accounts.length !== users.length)
    throw Error("Identity inventory changed");
  const tables = structuredClone(source.tables);
  for (const [i, row] of (tables.users ?? []).entries()) {
    const link = accounts.find(
      (u) => u.email === users[i].email && u.emailVerified === 1,
    );
    if (!link) throw Error("Identity was not provisioned");
    row.authId = link.id;
  }
  const bytes = Buffer.from(JSON.stringify(tables));
  const updates = { seed: digest(bytes), revision: 0, changes: [] };
  new Records(tables, updates);
  const original = await read("original");
  if (!original) await save("original", bytes, null);
  else if (!original.bytes.equals(bytes))
    throw Error("A different original is already present");
  // The update journal is the final publication marker. A partial import
  // cannot turn an existing account into an empty workspace.
  if (!(await read("updates")))
    await save("updates", Buffer.from(JSON.stringify(updates)), null);
  return verifyOriginal(source);
}

import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import schema from "../../convex/schema";
import type { Doc } from "../../convex/_generated/dataModel";
import type { Identity } from "./identity";
import { Conflict, digest, exclusive, required, save } from "./storage";

export type Row = {
  _id: string;
  _creationTime: number;
  [key: string]: unknown;
};
export type Tables = Record<string, Row[]>;
type Change = [string, string, Row | null];
export type Updates = { seed: string; revision: number; changes: Change[] };
type Definition = {
  indexes: Array<{ indexDescriptor: string; fields: string[] }>;
  validator: { json: Rule };
};
const definitions = schema.tables as unknown as Record<string, Definition>;
const blocked = new Set(["accountLinks", "accountImport"]);
const validTable = (key: string) =>
  Object.hasOwn(definitions, key) && !blocked.has(key);
const validId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
const copy = <T>(data: T): T => JSON.parse(JSON.stringify(data));
const sort = (a: unknown, b: unknown) =>
  a === b ? 0 : a == null ? -1 : b == null ? 1 : a < b ? -1 : 1;

type Field = { optional: boolean; fieldType: Rule };
export type Rule = { type: string; tableName?: string; value?: unknown };
export function valid(
  rule: Rule,
  data: unknown,
  ids: (table: string, id: string) => boolean,
): boolean {
  switch (rule.type) {
    case "id":
      return validId(data) && ids(rule.tableName!, data);
    case "string":
      return typeof data === "string";
    case "boolean":
      return typeof data === "boolean";
    case "number":
    case "float64":
      return typeof data === "number" && Number.isFinite(data);
    case "null":
      return data === null;
    case "any":
      return data !== undefined;
    case "literal":
      return data === rule.value;
    case "array":
      return (
        Array.isArray(data) &&
        data.every((x) => valid(rule.value as Rule, x, ids))
      );
    case "union":
      return (rule.value as Rule[]).some((r) => valid(r, data, ids));
    case "object": {
      const fields = rule.value as Record<string, Field>;
      if (!data || typeof data !== "object" || Array.isArray(data))
        return false;
      return (
        Object.keys(data).every((key) => Object.hasOwn(fields, key)) &&
        Object.entries(fields).every(([key, field]) =>
          Object.hasOwn(data, key)
            ? valid(
                field.fieldType,
                (data as Record<string, unknown>)[key],
                ids,
              )
            : field.optional,
        )
      );
    }
    default:
      return false;
  }
}

class Range {
  tests: Array<(row: Row) => boolean> = [];
  private check(field: string, value: unknown, fn: (n: number) => boolean) {
    this.tests.push((row) => fn(sort(row[field], value)));
    return this;
  }
  eq(field: string, value: unknown) {
    return this.check(field, value, (x) => x === 0);
  }
  gt(field: string, value: unknown) {
    return this.check(field, value, (x) => x > 0);
  }
  gte(field: string, value: unknown) {
    return this.check(field, value, (x) => x >= 0);
  }
  lt(field: string, value: unknown) {
    return this.check(field, value, (x) => x < 0);
  }
  lte(field: string, value: unknown) {
    return this.check(field, value, (x) => x <= 0);
  }
}
class Selection {
  private fields: string[] = [];
  private range = new Range();
  private direction = 1;
  constructor(
    private name: string,
    private items: () => Row[],
  ) {}
  withIndex(name: string, fn?: (range: Range) => void) {
    const index = definitions[this.name].indexes.find(
      (i) => i.indexDescriptor === name,
    );
    if (!index) throw Error("Unrecognized index");
    this.fields = index.fields;
    fn?.(this.range);
    return this;
  }
  order(order: "desc" | "asc") {
    this.direction = order === "desc" ? -1 : 1;
    return this;
  }
  private sorted() {
    const fields = [...this.fields, "_creationTime", "_id"];
    return this.items()
      .filter((row) => this.range.tests.every((fn) => fn(row)))
      .sort((a, b) => {
        for (const field of fields) {
          const d = sort(a[field], b[field]);
          if (d) return d * this.direction;
        }
        return 0;
      });
  }
  async collect() {
    return copy(this.sorted());
  }
  async take(n: number) {
    return copy(this.sorted().slice(0, n));
  }
  async first() {
    return copy(this.sorted()[0] ?? null);
  }
  async unique() {
    const items = this.sorted();
    if (items.length > 1) throw Error("A unique entry was expected");
    return copy(items[0] ?? null);
  }
}

// The original export is immutable. Changes are committed together in a
// versioned journal, keyed by the original table and document IDs.
export class Records {
  private rows = new Map<string, Map<string, Row>>();
  private ids = new Map<string, string>();
  private edits = new Map<string, Change>();
  private clock = 0;
  dirty = false;
  constructor(
    base: Tables,
    public updates: Updates,
  ) {
    for (const [name, values] of Object.entries(base)) {
      if (!validTable(name) && values.length)
        throw Error("Unknown or unprocessed records");
      for (const row of values) {
        if (this.ids.has(row._id)) throw Error("Duplicate document ID");
        this.load(name, row._id, row);
      }
    }
    for (const [name, id, row] of updates.changes) {
      this.load(name, id, row);
      this.edits.set(id, [name, id, row]);
    }
  }
  private load(name: string, id: string, row: Row | null) {
    if (
      !validId(id) ||
      !validTable(name) ||
      (this.ids.has(id) && this.ids.get(id) !== name)
    )
      throw Error("Unknown record");
    const table = this.rows.get(name) ?? new Map<string, Row>();
    this.rows.set(name, table);
    if (row) {
      if (row._id !== id || !Number.isFinite(row._creationTime))
        throw Error("Invalid record");
      this.clock = Math.max(this.clock, row._creationTime);
      this.ids.set(id, name);
      table.set(id, row);
    } else {
      this.ids.delete(id);
      table.delete(id);
    }
  }
  private change(name: string, id: string, row: Row | null) {
    this.load(name, id, row);
    this.edits.set(id, [name, id, row]);
    this.dirty = true;
  }
  snapshot() {
    return {
      seed: this.updates.seed,
      revision: this.updates.revision + 1,
      changes: [...this.edits.values()],
    };
  }
  all(): Tables {
    return copy(
      Object.fromEntries(
        [...this.rows].map(([name, table]) => [name, [...table.values()]]),
      ),
    );
  }
  profile(authId: string) {
    const found = [...(this.rows.get("users")?.values() ?? [])].filter(
      (r) => r.authId === authId,
    );
    if (found.length > 1) throw Error("Multiple profiles");
    return copy(found[0] ?? null) as Doc<"users"> | null;
  }
  agentOwner(hash: string) {
    const key = [...(this.rows.get("agentKeys")?.values() ?? [])].find(
      (r) => r.digest === hash,
    );
    if (
      !key ||
      typeof key.expiresAt !== "number" ||
      key.expiresAt <= Date.now()
    )
      return null;
    return this.rows.get("users")?.get(String(key.userId))?.authId as
      | string
      | undefined;
  }
  ensure(person: Identity) {
    if (!person.id || (!person.emailVerified && !person.hasPassword))
      throw Error("Authenticated account required");
    const email = person.email.toLowerCase().trim();
    const profile = this.profile(person.id);
    if (profile) {
      // An unverified address can only be used for its own new workspace.
      if (!person.emailVerified && (profile.clerkId || profile.role === "admin"))
        throw Error("Verified account required");
      if (profile.email.toLowerCase().trim() !== email)
        throw Error("Account email mismatch");
      return profile;
    }
    if (
      [...(this.rows.get("users")?.values() ?? [])].some(
        (r) => String(r.email).trim().toLowerCase() === email,
      )
    )
      throw Error("Account requires operator review");
    const id = randomBytes(16).toString("hex");
    this.change("users", id, {
      _id: id,
      _creationTime: Date.now(),
      authId: person.id,
      email,
      name: person.name?.trim() || email.split("@")[0],
      createdAt: Date.now(),
      onboardingComplete: false,
    });
    return this.profile(person.id)!;
  }

  scoped(subject: string, write: boolean, admin = false) {
    const owner = this.profile(subject);
    if (!owner) throw Error("Authentication required");
    const visible = (name: string, row: Row) =>
      name === "users"
        ? row._id === owner._id || (admin && owner.role === "admin")
        : row.userId === owner._id;
    const find = (name: string, id: string) => {
      const row = this.rows.get(name)?.get(id);
      return row && visible(name, row) ? row : null;
    };
    const verify = (name: string, id: string) => !!find(name, id);
    const store = (table: string, id: string, row: Row | null) => {
      if (!write || !validTable(table)) throw Error("Read only");
      if (row) {
        if (!visible(table, row)) throw Error("Different account");
        const body = { ...row } as Record<string, unknown>;
        delete body._id;
        delete body._creationTime;
        // Old records may refer to retired trackers. Require well-formed IDs
        // here and require live owner-bound IDs on all request arguments.
        if (
          !valid(
            definitions[table].validator.json,
            body,
            (type, key) => !this.ids.has(key) || verify(type, key),
          )
        )
          throw Error("Invalid report fields in " + table);
      }
      this.change(table, id, row);
    };
    const db = {
      get: async (name: string, id?: string) =>
        copy(
          id === undefined
            ? find(this.ids.get(name) ?? "", name)
            : find(name, id),
        ),
      normalizeId: (table: string, id: string) =>
        verify(table, id) ? id : null,
      query: (name: string) => {
        if (!validTable(name)) throw Error("Unknown collection");
        return new Selection(name, () =>
          [...(this.rows.get(name)?.values() ?? [])].filter((row) =>
            visible(name, row),
          ),
        );
      },
      insert: async (table: string, value: Record<string, unknown>) => {
        if (table === "users" || "_id" in value || "_creationTime" in value)
          throw Error("Invalid create");
        const id = randomBytes(16).toString("hex");
        this.clock = Math.max(Date.now(), this.clock + 0.001);
        store(table, id, {
          ...copy(value),
          _id: id,
          _creationTime: this.clock,
        });
        return id;
      },
      patch: async (
        first: string,
        next: string | Record<string, unknown>,
        payload?: Record<string, unknown>,
      ) => {
        const name = typeof next === "string" ? first : this.ids.get(first)!;
        const id = typeof next === "string" ? next : first;
        const value = typeof next === "string" ? payload! : next;
        const existing = find(name, id);
        if (
          !existing ||
          Object.keys(value).some((k) =>
            [
              "_id",
              "_creationTime",
              "userId",
              "authId",
              "clerkId",
              "email",
            ].includes(k),
          )
        )
          throw Error("Invalid update");
        if (
          name === "users" &&
          ("role" in value || "plan" in value) &&
          !(admin && owner.role === "admin")
        )
          throw Error("Not allowed");
        store(name, id, copy({ ...existing, ...value }));
      },
      delete: async (first: string, second?: string) => {
        const name = second === undefined ? this.ids.get(first)! : first,
          id = second ?? first;
        if (name === "users" || !find(name, id)) throw Error("Invalid removal");
        store(name, id, null);
      },
    };
    return { db, verify, owner };
  }
}

async function load() {
  const [revision, original] = await Promise.all([
    required("updates"),
    required("original"),
  ]);
  const updates: Updates = JSON.parse(revision.bytes.toString());
  if (digest(original.bytes) !== updates.seed)
    throw Error("Mismatched original");
  return {
    records: new Records(JSON.parse(original.bytes.toString()), updates),
    etag: revision.etag,
  };
}
export async function query<T>(fn: (r: Records) => Promise<T> | T): Promise<T> {
  const { records } = await load();
  const result = await fn(records);
  if (records.dirty) throw Error("Writes are not permitted in a read");
  return result;
}
export async function mutate<T>(
  fn: (r: Records) => Promise<T> | T,
): Promise<T> {
  return exclusive("updates", async () => {
    for (let i = 0; ; i++) {
      const { records, etag } = await load();
      const result = await fn(records);
      if (!records.dirty) return result;
      try {
        await save(
          "updates",
          Buffer.from(JSON.stringify(records.snapshot())),
          etag,
        );
        return result;
      } catch (error) {
        if (!(error instanceof Conflict) || i >= 4) throw error;
        // Re-evaluate all ownership checks, revision guards and changes on
        // the new version. No outside effects run before this save succeeds.
        await delay(Math.random() * 35 * (i + 1));
      }
    }
  });
}

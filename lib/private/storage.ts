// Server-side encrypted documents for the Reports Vercel project.
// Both adapters require an exact version for a replacement. A failed
// conditional write can never turn into an unconditional overwrite.
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  hkdfSync,
  randomBytes,
  randomUUID,
} from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";

export type Name = "identity" | "original" | "updates";
type Version = { bytes: Buffer; etag: string };
export class Conflict extends Error {
  constructor() {
    super("A newer version has already been saved.");
  }
}

const prefix = "reports-v1";
const header = Buffer.from("RQ01");
const maxSize = 64 * 1024 * 1024;
export const digest = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");

function key(name: Name) {
  const secret = process.env.REPORTS_STORE_SECRET;
  if (!secret || !/^[a-f0-9]{64}$/.test(secret))
    throw Error("Missing Reports storage key");
  return Buffer.from(
    hkdfSync("sha256", Buffer.from(secret, "hex"), prefix, name, 32),
  );
}

export function seal(name: Name, bytes: Buffer) {
  if (!bytes.length || bytes.length > maxSize)
    throw Error("Storage limit reached");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(name), iv);
  cipher.setAAD(Buffer.from(prefix + "/" + name));
  const data = Buffer.concat([cipher.update(gzipSync(bytes)), cipher.final()]);
  return Buffer.concat([header, iv, cipher.getAuthTag(), data]);
}
export function unseal(name: Name, bytes: Buffer) {
  if (!bytes.subarray(0, 4).equals(header))
    throw Error("Unknown Reports storage format");
  const decoder = createDecipheriv(
    "aes-256-gcm",
    key(name),
    bytes.subarray(4, 16),
  );
  decoder.setAAD(Buffer.from(prefix + "/" + name));
  decoder.setAuthTag(bytes.subarray(16, 32));
  return gunzipSync(
    Buffer.concat([decoder.update(bytes.subarray(32)), decoder.final()]),
    { maxOutputLength: maxSize },
  );
}

// The file implementation is strictly for localhost tests. Production must
// never fall back to an empty file system or a development mailbox.
function localDirectory() {
  const dir = process.env.REPORTS_LOCAL_DATA;
  if (!dir) return;
  if (
    process.env.VERCEL ||
    !isAbsolute(dir) ||
    !["localhost", "127.0.0.1"].includes(
      new URL(process.env.SITE_URL || "").hostname,
    )
  )
    throw Error("Local storage is restricted to local tests");
  return dir;
}
function remote() {
  // Use the deployment's short-lived OIDC identity. No static read/write
  // credential is accepted or distributed to development or preview builds.
  const storeId = process.env.BLOB_STORE_ID;
  if (
    !storeId ||
    process.env.VERCEL_ENV !== "production" ||
    process.env.BLOB_READ_WRITE_TOKEN
  )
    throw Error("Private Reports storage is not configured");
  return { storeId, access: "private" as const };
}
async function diskGet(file: string): Promise<Version | null> {
  const bytes = await readFile(/*turbopackIgnore: true*/ file).catch((e) => {
    if (e.code === "ENOENT") return null;
    throw e;
  });
  return bytes ? { bytes, etag: digest(bytes) } : null;
}
// Retain ciphertext only. Verify mutable versions at the origin on every
// request. Reuse the immutable source only for the lifetime of this process.
const cached = new Map<Name, Version>();
async function readEncrypted(name: Name): Promise<Version | null> {
  const dir = localDirectory();
  if (dir) return diskGet(join(/*turbopackIgnore: true*/ dir, name));
  const previous = cached.get(name);
  if (name === "original" && previous) return previous;
  const record = await get(prefix + "/" + name + ".bin", {
    ...remote(),
    useCache: false,
    abortSignal: AbortSignal.timeout(15000),
    ...(previous ? { ifNoneMatch: previous.etag } : {}),
  });
  if (record?.statusCode === 304 && previous) return previous;
  if (record === null) return null;
  if (record.statusCode !== 200 || !record.blob.etag)
    throw Error("The stored version is unavailable");
  // Vercel may serve a compressed response with W/ in front of the same
  // quoted object tag. Blob's conditional PUT requires the origin tag. Use
  // only this response's version, never HEAD's version from a later read.
  // A changed origin still rejects the write, and unseal authenticates the bytes.
  const etag = record.blob.etag.replace(/^W\/(?=")/, "");
  const item = {
    bytes: Buffer.from(await new Response(record.stream).arrayBuffer()),
    etag,
  };
  cached.set(name, item);
  return item;
}

export async function read(name: Name): Promise<Version | null> {
  const result = await readEncrypted(name);
  return result && { bytes: unseal(name, result.bytes), etag: result.etag };
}
export async function required(name: Name) {
  const item = await read(name);
  if (!item) throw Error("Reports storage has not been initialized");
  return item;
}

export async function save(
  name: Name,
  contents: Buffer,
  previous: string | null,
) {
  if (previous !== null && (name === "original" || !previous))
    throw Error("Invalid storage revision");
  const bytes = seal(name, contents);
  const dir = localDirectory();
  if (dir) {
    await mkdir(dir, { recursive: true, mode: 0o700 });
    const file = join(/*turbopackIgnore: true*/ dir, name),
      lock = file + ".lock",
      tmp = file + "." + randomUUID();
    await writeFile(lock, "", { flag: "wx", mode: 0o600 }).catch((e) => {
      if (e.code === "EEXIST") throw new Conflict();
      throw e;
    });
    try {
      const existing = await diskGet(file);
      if ((existing?.etag ?? null) !== previous) throw new Conflict();
      await writeFile(tmp, bytes, { mode: 0o600, flag: "wx", flush: true });
      await rename(tmp, file);
    } finally {
      await unlink(tmp).catch(() => {});
      await unlink(lock);
    }
    return;
  }
  try {
    const saved = await put(prefix + "/" + name + ".bin", bytes, {
      ...remote(),
      addRandomSuffix: false,
      contentType: "application/octet-stream",
      ...(previous
        ? { allowOverwrite: true, ifMatch: previous }
        : { allowOverwrite: false }),
      abortSignal: AbortSignal.timeout(20000),
    });
    cached.set(name, { bytes, etag: saved.etag });
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError) throw new Conflict();
    throw error;
  }
}

const pending = new Map<Name, Promise<void>>();
export async function exclusive<T>(
  name: Name,
  work: () => Promise<T>,
): Promise<T> {
  const prior = pending.get(name) ?? Promise.resolve();
  let finish!: () => void;
  const task = new Promise<void>((resolve) => {
    finish = resolve;
  });
  pending.set(name, task);
  try {
    await prior;
    return await work();
  } finally {
    finish();
    if (pending.get(name) === task) pending.delete(name);
  }
}

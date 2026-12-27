// The input belongs to the site owner. Keep its bytes out of source control.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const release = Object.freeze({
  js: "8a29a7fe418b6906c2f7ff8fc1c58d6f9da220448168601c0b4937405324dfec",
  css: "d1d246f87eab2e4aeb60e1659b17b311f8e97ebcf20bf7f564b43cdadb03da17",
  woff2: "e24cec106619c03f0b3519e31b9bc55e0d5e926b6a95b8d798cd8cef215b1505",
});

export function archiveName(type) {
  if (!Object.hasOwn(release, type)) throw Error("Unknown theme file");
  return "reports-theme/" + release[type] + "." + type;
}

export function verify(type, data) {
  if (createHash("sha256").update(data).digest("hex") !== release[type])
    throw Error(
      "Unrecognized theme build. Review the new release before adapting it.",
    );
  return data;
}

export async function fromOwner(type, env) {
  const file = release[type].slice(0, 14) + "." + type;
  if (env.REPORTS_THEME_DIR)
    return verify(type, await readFile(join(env.REPORTS_THEME_DIR, file)));
  const origin = env.REPORTS_THEME_ORIGIN;
  if (!origin || new URL(origin).protocol !== "https:")
    throw Error(
      "Supply REPORTS_THEME_DIR or the licensed site's REPORTS_THEME_ORIGIN.",
    );
  const response = await fetch(new URL(file, origin.replace(/\/?$/, "/")), {
    redirect: "error",
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok)
    throw Error(
      "Owner's distribution is unavailable (" + response.status + ")",
    );
  return verify(type, Buffer.from(await response.arrayBuffer()));
}

export async function fromArchive(type, storeId) {
  const { get } = await import("@vercel/blob");
  const file = await get(archiveName(type), {
    storeId,
    access: "private",
    useCache: false,
    abortSignal: AbortSignal.timeout(15000),
  });
  if (file === null) return null;
  if (file.statusCode !== 200) throw Error("Could not load the pinned theme");
  return Buffer.from(await new Response(file.stream).arrayBuffer());
}

export async function getFile(
  type,
  env = process.env,
  readArchive = fromArchive,
) {
  if (
    env.VERCEL_ENV === "production" &&
    env.BLOB_STORE_ID &&
    !env.REPORTS_THEME_DIR
  ) {
    const bytes = await readArchive(type, env.BLOB_STORE_ID);
    if (bytes) return verify(type, bytes);
  }
  return fromOwner(type, env);
}

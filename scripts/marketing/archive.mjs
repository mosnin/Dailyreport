// Explicit, one-time operator command. The normal build only reads the archive.
import { put } from "@vercel/blob";
import {
  archiveName,
  fromArchive,
  fromOwner,
  release,
  verify,
} from "./release.mjs";

const env = process.env;
const storeId = env.BLOB_STORE_ID;
if (
  env.VERCEL_ENV !== "production" ||
  !storeId ||
  env.BLOB_READ_WRITE_TOKEN ||
  env.SITE_URL !== "https://www.reports.quest"
)
  throw Error(
    "Use the production Reports project's private storage connection.",
  );

for (const type of Object.keys(release)) {
  if (!(await fromArchive(type, storeId))) {
    const bytes = await fromOwner(type, env);
    await put(archiveName(type), bytes, {
      storeId,
      access: "private",
      allowOverwrite: false,
      addRandomSuffix: false,
      contentType: "application/octet-stream",
      abortSignal: AbortSignal.timeout(20000),
    });
  }
  verify(type, await fromArchive(type, storeId));
  console.log("Verified private theme archive", type);
}

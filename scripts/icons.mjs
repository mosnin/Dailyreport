// Only the selected Solid drawings are needed. The licence and original icon
// modules never enter the build or the repository.
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { brotliDecompressSync } from "node:zlib";

const revision = "0d8e3d284e24e5356d7a84ffde2fa20b337000717670d35bc6a65e98bf6c4e9a";
const encoded = process.env.REPORTS_ICON_FILE
  ? await readFile(process.env.REPORTS_ICON_FILE, "utf8")
  : process.env.REPORTS_ICON_DRAWINGS;
if (!encoded) throw Error("Supply the private Reports icon release in REPORTS_ICON_FILE or REPORTS_ICON_DRAWINGS.");
const bytes = brotliDecompressSync(Buffer.from(encoded, "base64"), { maxOutputLength: 512 * 1024 });
if (createHash("sha256").update(bytes).digest("hex") !== revision) throw Error("Unexpected Reports icon release");
const icons = JSON.parse(bytes);
const dest = new URL("../components/icons/drawings.generated.ts", import.meta.url);
// Individual named exports let the bundler discard unused artwork.
const lines = Object.entries(icons).map(([id, markup]) => {
  if (!/^[a-z][a-z0-9-]+$/.test(id) || typeof markup !== "string") throw Error("Unexpected drawing");
  return "export const " + id.replaceAll("-", "_") + "_icon = " + JSON.stringify(markup) + ";";
});
await writeFile(dest, "// Jiggicons Solid. Licensed for this application only.\n" + lines.join("\n") + "\n");

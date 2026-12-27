// Copy only the browser-side Applied IQ modules from an adjacent educate checkout.
// Production renders its own client. It never evaluates HTML received from another service.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { createHash } from "node:crypto";
const source = resolve(process.env.EDUCATE_DIR || "../educate");
const target = resolve("components/university");
const paths = [
  ...["Controls", "Focus", "Forms", "Graph", "NodeAvatar", "Resizer", "Views", "Workspace", "shared"].map(
    (name) => "app/" + name + ".jsx",
  ),
  "app/university.css",
  ...["atlas", "examples", "import", "model", "seminars", "standards", "skills"].map(
    (name) => "lib/" + name + ".mjs",
  ),
  ...["canvas-navigation", "table-behaviors", "resizable-panels"].map((name) => "lib/craft/" + name + ".js"),
  "lib/explore/navigation.js",
  ...["cue", "gpu", "spatial", "terrain"].map((name) => "lib/lab/" + name + ".js"),
  ...["uiarc", "inter", "geist", "d3-force-3d", "mermaid", "lucide-react", "dompurify", "DOMPurify-MPL"].map(
    (name) => "licenses/" + name + ".txt",
  ),
];
const validate = process.argv.includes("--verify");
const snapshot = {};
for (const path of paths) {
  const data = readFileSync(join(validate ? target : source, path));
  if (!validate) {
    mkdirSync(dirname(join(target, path)), { recursive: true });
    writeFileSync(join(target, path), data);
  }
  snapshot[path] = createHash("sha256").update(data).digest("hex");
}
const dest = join(target, "source.json");
const manifest = JSON.stringify(snapshot, null, 2) + "\n";
if (validate) {
  if (manifest !== readFileSync(dest, "utf8")) throw Error("Refresh the Applied IQ snapshot from educate.");
} else writeFileSync(dest, manifest);
console.log("Verified " + paths.length + " Applied IQ sources and licenses.");

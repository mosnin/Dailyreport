// Wire two fresh development checkouts together without copying production keys.
import { createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes } from "node:crypto";
import { appendFileSync, chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { resolve } from "node:path";

const webFile = resolve(".env.local");
const serviceFile = resolve("../educate/.env.local");
const serviceOrigin = "http://127.0.0.1:3112";
const webOrigin = "http://localhost:3000";
const graph = "http://127.0.0.1:7474";
const read = path => existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : {};
const web = { ...read(".env"), ...read(webFile), ...process.env };
const dev = /^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/;
if (!existsSync(webFile) || !web.CONVEX_DEPLOYMENT?.startsWith("anonymous:") ||
    !dev.test(web.NEXT_PUBLIC_CONVEX_URL ?? "") || !dev.test(web.NEXT_PUBLIC_CONVEX_SITE_URL ?? "") ||
    web.CONVEX_DEPLOY_KEY || web.VERCEL || web.CONVEX_SELF_HOSTED_URL)
  throw Error("Run this only after setting up a fresh anonymous local Reports deployment.");
if (!existsSync("../educate/app/api/reports/route.js") || !existsSync("../educate/server/neo.mjs"))
  throw Error("Place the Applied IQ checkout in ../educate first.");

const privateKey = () => generateKeyPairSync("ed25519").privateKey
  .export({ type: "pkcs8", format: "der" }).toString("base64");
const publicKey = key => createPublicKey(createPrivateKey({
  key: Buffer.from(key, "base64"), type: "pkcs8", format: "der",
})).export({ type: "spki", format: "der" }).toString("base64");
const lines = env => "\n" + Object.entries(env).map(([key, value]) => key + "=" + value).join("\n") + "\n";

if (existsSync(serviceFile) || web.APPLIED_ISSUER_KEY || web.APPLIED_URL || existsSync("../educate/.env")) {
  const current = read(serviceFile);
  if (web.APPLIED_URL !== serviceOrigin || !web.APPLIED_ISSUER_KEY ||
      current.NEO4J_URI !== graph || current.NEXT_PUBLIC_REPORTS_URL !== webOrigin ||
      !current.APPLIED_RECORD_KEY || !current.EDUCATE_SIGNING_KEY || !current.NEO4J_PASSWORD ||
      current.REPORTS_VERIFY_KEY !== publicKey(web.APPLIED_ISSUER_KEY)) {
    throw Error("Existing configuration detected. No changes made. Use fresh local checkouts.");
  }
  console.log("Local Reports and Applied IQ keys already match. No changes made.");
} else {
  const issuer = privateKey();
  writeFileSync(serviceFile, lines({
    NEXT_PUBLIC_REPORTS_URL: webOrigin,
    REPORTS_VERIFY_KEY: publicKey(issuer),
    APPLIED_RECORD_KEY: randomBytes(32).toString("base64"),
    EDUCATE_SIGNING_KEY: privateKey(),
    NEO4J_DATABASE: "neo4j",
    NEO4J_USERNAME: "neo4j",
    NEO4J_PASSWORD: randomBytes(30).toString("hex"),
    NEO4J_URI: graph,
  }), { mode: 0o600, flag: "wx" });
  chmodSync(webFile, 0o600);
  appendFileSync(webFile, lines({ APPLIED_URL: serviceOrigin, APPLIED_ISSUER_KEY: issuer }));
  console.log("Paired local Reports and Applied IQ. Restart the web app after starting the graph and learning service.");
}

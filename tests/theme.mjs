import { test } from "node:test";
import assert from "node:assert/strict";
import {
  archiveName,
  getFile,
  release,
} from "../scripts/marketing/release.mjs";
import { readFile } from "node:fs/promises";
import mark from "../lib/reports-mark.json" with { type: "json" };

test("the archive can only address pinned theme components", () => {
  const files = Object.keys(release).map(archiveName);
  assert.equal(files.length, 3);
  for (const path of files)
    assert.match(path, /^reports-theme\/[0-9a-f]{64}\.(?:js|css|woff2)$/);
  assert.throws(() => archiveName("identity"), /Unknown theme file/);
});

test("production rejects changed bytes and previews never read private storage", async () => {
  const env = { VERCEL_ENV: "production", BLOB_STORE_ID: "fictional" };
  let calls = 0;
  const different = async (_type, store) => {
    assert.equal(store, env.BLOB_STORE_ID);
    calls++;
    return Buffer.from("unrecognized release");
  };
  await assert.rejects(
    getFile("css", env, different),
    /Unrecognized theme build/,
  );
  await assert.rejects(
    getFile("css", { ...env, VERCEL_ENV: "preview" }, different),
    /Supply REPORTS_THEME_DIR/,
  );
  assert.equal(calls, 1);
});

test("the favicon uses the site's journal mark", async () => {
  const svg = await readFile(
    new URL("../public/icon.svg", import.meta.url),
    "utf8",
  );
  for (const d of Object.values(mark)) assert.ok(svg.includes('d="' + d + '"'));
});

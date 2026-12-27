// Build only from the licensed production distribution supplied by the owner.
// The downloaded files, generated JS, font and stylesheet are not Git sources.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
import vm from "node:vm";
import { adapt } from "./adapt.mjs";
import { journalPrint } from "./journal.mjs";

const files = {
  js: "8a29a7fe418b6906c2f7ff8fc1c58d6f9da220448168601c0b4937405324dfec",
  css: "d1d246f87eab2e4aeb60e1659b17b311f8e97ebcf20bf7f564b43cdadb03da17",
  woff2: "e24cec106619c03f0b3519e31b9bc55e0d5e926b6a95b8d798cd8cef215b1505",
};
const dir = resolve("public/reports-site");
const hash = (data) => createHash("sha256").update(data).digest("hex");
async function getFile(type) {
  const expected = files[type],
    file = expected.slice(0, 14) + "." + type;
  let data;
  if (process.env.REPORTS_THEME_DIR)
    data = await readFile(join(process.env.REPORTS_THEME_DIR, file));
  else {
    const base = process.env.REPORTS_THEME_ORIGIN;
    if (!base || new URL(base).protocol !== "https:")
      throw Error(
        "Supply REPORTS_THEME_DIR or the licensed site's REPORTS_THEME_ORIGIN.",
      );
    const url = new URL(file, base.replace(/\/?$/, "/"));
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok)
      throw Error(
        "Owner's distribution is unavailable (" + response.status + ")",
      );
    data = Buffer.from(await response.arrayBuffer());
  }
  if (hash(data) !== expected)
    throw Error(
      "Unrecognized theme build. Review the new release before adapting it.",
    );
  return data;
}
export async function build() {
  const [original, stylesheet, font, overrides] = await Promise.all([
    getFile("js"),
    getFile("css"),
    getFile("woff2"),
    readFile(new URL("./black.css", import.meta.url), "utf8"),
  ]);
  const siteOnly =
    process.env.REPORTS_SITE_ONLY === "1" &&
    process.env.NEXT_PUBLIC_REPORTS_BACKEND !== "private";
  const adapted = adapt(original.toString("utf8"));
  const code = siteOnly
    ? adapted.replaceAll('"/agents"', '"/connect"')
    : adapted;
  const css =
    stylesheet
      .toString("utf8")
      .replace(/url\([^)]*\.woff2\)/, "url(./geist.woff2)")
      .replace(/url\([^)]*hand\.webp\)/, "url(./journal.svg)")
      .replaceAll("data-hand-", "data-journal-") +
    "\n" +
    overrides;
  // Use the same root for server markup and browser hydration. No screenshot
  // or second copy of the site's layout is involved.
  const require = createRequire(import.meta.url);
  const React = require("react");
  const { renderToString } = require("react-dom/server");
  const start = code.indexOf("var A3=ie(Ie()),C3=");
  if (start < 0 || React.version !== "19.2.4")
    throw Error("Check the theme's React entry point");
  const server =
    code.slice(0, start).replace("Q1.exports=J1()", "Q1.exports=React") +
    "globalThis.Site=M3})();";
  const env = vm.createContext({
    React,
    URL,
    console,
    TextEncoder,
    TextDecoder,
    performance,
    queueMicrotask,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  });
  vm.runInContext(server, env, { timeout: 9000 });
  const id = hash(code + css).slice(0, 14);
  const notice = siteOnly
    ? "<p><strong>Service update</strong>  New connections are paused while account access is being restored. The setup instructions below apply once service resumes.</p>"
    : "";
  const agents = siteOnly
    ? "Agent connections"
    : '<a href="/agents">Agent connections</a>';
  const connect = `<h1>Connect an assistant to Reports</h1>${notice}<p>Use one connection for each assistant. You can give it access to your daily reports, progress trackers, study log or Applied IQ curriculum.</p><h2>Connect over MCP</h2><ol><li>Sign in and open ${agents}. Give the assistant a name and choose what it can read or change.</li><li>Choose <strong>Create token</strong>, then <strong>Test connection</strong>. Save the token in your client’s secret store. You’ll only see it once.</li><li>Choose Streamable HTTP and enter <code>https://www.reports.quest/mcp</code>. Choose bearer token authentication. If your client asks for a header, use <code>Authorization: Bearer YOUR_TOKEN</code>.</li></ol><h2>Try a daily check-in</h2><p>Ask your assistant to read today’s report, ask what’s missing and draft tomorrow’s plan. Review the changes before it saves.</p><h2>Review access</h2><p>Connections expire after 90 days. You can revoke access at any time in ${agents}.</p>`;
  const html = (article = "") => {
    const markup = renderToString(
      React.createElement(env.Site, { page: "", article }),
    );
    const title = article
      ? "Connect MCP to Reports"
      : "Reports | Daily reports, progress and learning";
    if (
      /poggle|handoff|coding agents|orders export|revision 18|\/sign_in|per developer|CSV columns/i.test(
        markup,
      )
    )
      throw Error("Unexpected source branding in Reports");
    return `<!doctype html><html lang="en" class="dark" style="color-scheme:dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#000000"><title>${title}</title><meta name="description" content="Write a daily report, follow your progress and practice what you learn with Applied IQ."><link rel="canonical" href="https://www.reports.quest/${article ? "connect" : ""}"><link rel="icon" href="/icon.svg"><link rel="manifest" href="/manifest.json"><link rel="preload" href="/reports-site/geist.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/reports-site/${id}.css"><script defer src="/reports-site/${id}.js"></script><noscript><style>[data-intro-cover]{display:none!important} *{opacity:1!important;transform:none!important} #how-it-works{height:auto!important}</style></noscript></head><body class="min-h-screen bg-background font-sans text-foreground antialiased"><div id="site">${markup}</div></body></html>`;
  };
  const homepage = html(),
    guide = html(connect);
  await mkdir(dir, { recursive: true });
  await Promise.all(
    Object.entries({
      [id + ".js"]: code,
      [id + ".css"]: css,
      "geist.woff2": font,
      "journal.svg": journalPrint(),
      "home.html": homepage,
      "connect.html": guide,
    }).map(([file, body]) => writeFile(join(dir, file), body)),
  );
  console.log("Reports theme rendered", id);
}
await build();

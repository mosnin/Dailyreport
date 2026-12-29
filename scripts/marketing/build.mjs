// Build only from the licensed production distribution supplied by the owner.
// The original files, generated JS, font and stylesheet are not Git sources.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
import vm from "node:vm";
import { build as bundle } from "esbuild";
import { adapt } from "./adapt.mjs";
import { journalFrames, journalPrint } from "./journal.mjs";

import { getFile } from "./release.mjs";

const dir = resolve("public/reports-site");
const hash = (data) => createHash("sha256").update(data).digest("hex");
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
  const field = await bundle({
    entryPoints:["scripts/marketing/field.ts"], write:false, bundle:true,
    define: { JOURNAL_VIEWS: JSON.stringify(journalFrames()) },
    format:"iife", globalName:"reportsMotion", minify:true, target:"es2020", platform:"browser",
  });
  const client = "(()=>{\n" + field.outputFiles[0].text + "\n;" + code + "\n;reportsMotion.start();})();";
  const id = hash(client + css).slice(0, 14);
  const notice = siteOnly
    ? "<p><strong>Service update</strong>  New connections are paused while account access is being restored. The setup instructions below apply once service resumes.</p>"
    : "";
  const agents = siteOnly
    ? "Agent connections"
    : '<a href="/agents">Agent connections</a>';
  const connect = [
    "<h1>Connect an assistant to Reports</h1>",
    notice,
    "<p>Give each assistant its own connection. You can share daily reports, progress trackers, study sessions and Applied IQ separately.</p>",
    "<h2>Set up MCP</h2>",
    "<ol>",
    `<li>Sign in and open ${agents}. Name your assistant and choose what it can read or change.</li>`,
    "<li>Choose <strong>Create token</strong>. Save the token in your client’s secret store before leaving the page. Choose <strong>Test connection</strong> to check its access.</li>",
    "<li>In your MCP client, select <strong>Streamable HTTP</strong>. Enter <code>https://www.reports.quest/mcp</code> as the server URL and use bearer authentication. If your client asks for a header, enter <code>Authorization: Bearer YOUR_TOKEN</code> with your token in place of <code>YOUR_TOKEN</code>.</li>",
    "</ol>",
    "<h2>Try a first request</h2>",
    "<p>Choose a request that matches the access you gave your assistant.</p>",
    "<p><strong>Daily reports</strong><br>“Read today’s report. Ask what’s missing, one question at a time. Show me a draft before saving.”</p>",
    "<p><strong>Progress trackers</strong><br>“Compare the last seven days with the week before. Which days have no entry? Give me one target for next week.”</p>",
    "<p><strong>Applied IQ</strong><br>“Find a topic due for review. Give me a new problem and wait for my answer before showing the reasoning.”</p>",
    "<h2>Review access</h2>",
    `<p>Anyone with your token can use its permissions for 90 days. If a token is lost or shared, revoke it in ${agents} and create a new one.</p>`,
  ].join("");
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
    // Home-screen bookmarks installed before the manifest gained /launch
    // still start at /. Ordinary web visits always get the public theme.
    const launch = article ? "" : '<script>if(location.pathname==="/"&&!location.search&&!location.hash&&!document.referrer.startsWith(location.origin+"/")&&(navigator.standalone===true||matchMedia("(display-mode: standalone)").matches))location.replace("/launch")</script>';
    return `<!doctype html><html lang="en" class="dark" style="color-scheme:dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#000000"><title>${title}</title><meta name="description" content="Write a daily report, follow your progress and practice what you learn with Applied IQ."><link rel="canonical" href="https://www.reports.quest/${article ? "connect" : ""}"><link rel="icon" href="/icon.svg"><link rel="manifest" href="/manifest.json"><link rel="apple-touch-icon" href="/icons/icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">${launch}<link rel="preload" href="/reports-site/geist.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/reports-site/${id}.css"><script defer src="/reports-site/${id}.js"></script><noscript><style>[data-intro-cover]{display:none!important} *{opacity:1!important;transform:none!important} #how-it-works{height:auto!important}</style></noscript></head><body class="min-h-screen bg-background font-sans text-foreground antialiased"><div id="site">${markup}</div></body></html>`;
  };
  const homepage = html(),
    guide = html(connect);
  await mkdir(dir, { recursive: true });
  await Promise.all(
    Object.entries({
      [id + ".js"]: client,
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

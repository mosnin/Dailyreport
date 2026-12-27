import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Serve the theme as its own document. No application state, account
// provider, or sample curriculum is initialized on the public site.
export async function marketingPage(name: "home" | "connect") {
  const html = await readFile(
    join(process.cwd(), "public/reports-site", name + ".html"),
    "utf8",
  );
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });
}

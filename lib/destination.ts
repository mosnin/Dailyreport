// Preserve report dates and graph selections across both account forms.
// Return only a relative application URL, never an API or another sign-in loop.
export function destination(value: unknown, fallback = "/today") {
  if (typeof value !== "string" || !value.startsWith("/") || /[\\\x00-\x1f\x7f]/.test(value)) return fallback;
  try {
    if (value.startsWith("//")) return fallback;
    const base = "https://www.reports.quest";
    const url = new URL(value, base);
    if (/%(?:2f|5c|[01][a-f0-9]|7f|25)/i.test(url.pathname)) return fallback;
    if (url.origin !== base || /^\/(?:\/|(?:sign-in|sign-up|login|signup|api|mcp|_next)(?:\/|$))/.test(url.pathname))
      return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

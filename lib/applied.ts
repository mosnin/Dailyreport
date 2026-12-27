import { createHash, createPrivateKey, randomUUID } from "node:crypto";
import { SignJWT } from "jose";

// The public application and the server API live on a separate Vercel project.
// Only the signed subject and the action chosen in Learn cross this boundary.
export const learnOrigin = new URL(process.env.APPLIED_URL || "https://applied-iq.vercel.app").origin;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export async function learningRequest(userId: string, resource: string, data?: unknown) {
  const body = JSON.stringify({ resource, data });
  const privateKey = createPrivateKey({
    key: Buffer.from(process.env.APPLIED_ISSUER_KEY!, "base64"),
    type: "pkcs8",
    format: "der",
  });
  const assertion = await new SignJWT({ body: digest(body) })
    .setProtectedHeader({ alg: "EdDSA" })
    .setIssuedAt()
    .setExpirationTime("30s")
    .setJti(randomUUID())
    .setSubject(digest("reports.quest/learn/" + userId))
    .setIssuer("reports.quest")
    .setAudience("applied-iq")
    .sign(privateKey);
  return fetch(learnOrigin + "/api/reports", {
    method: "POST",
    body,
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + assertion },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(26000),
  });
}

export async function learnPage(sample = false) {
  try {
    const shell = await fetch(learnOrigin + (sample ? "/sample" : "/learn"), {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!shell.ok || !shell.headers.get("content-type")?.includes("text/html"))
      throw Error("Learn unavailable");
    return new Response(shell.body, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "same-origin",
        "X-Frame-Options": "DENY",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "base-uri 'self'; object-src 'none'; frame-ancestors 'none'",
      },
    });
  } catch {
    return new Response(
      '<main style="background:#101116;color:white;font:16px system-ui;min-height:90vh;padding:5vw"><h1>Learn is temporarily unavailable</h1><p>Please refresh in a moment.</p><a style="color:#a2d5fc" href="/today">Back to Reports</a></main>',
      { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
    );
  }
}

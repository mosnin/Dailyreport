import { createHash, createPrivateKey, randomUUID } from "node:crypto";
import { SignJWT } from "jose";

// The curriculum API and signing keys live on a separate Vercel project.
// Only the signed subject and the action chosen in Learn cross this boundary.
export const learnOrigin = new URL(process.env.APPLIED_URL || "https://applied-iq.vercel.app").origin;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export async function learningRequest(userId: string, resource: string, data?: unknown, timeout = 26000) {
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
    signal: AbortSignal.timeout(timeout),
  });
}

import { createHash, createPrivateKey, randomUUID } from "node:crypto";
import { SignJWT } from "jose";

// The curriculum API and signing keys live on a separate Vercel project.
// Only the signed subject and the action chosen in Learn cross this boundary.
export const learnOrigin = new URL(process.env.APPLIED_URL || "https://applied-iq.vercel.app").origin;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

type Member = { externalId: string; user: { _creationTime: number; clerkId?: string } };

// Only a server-owned profile created after the final legacy write can be
// known to have no previous learning history. Never infer this from a missing
// record, an email address, a request body or an agent token.
export function newLearningMember(member: string | Member) {
  const since = Number(process.env.APPLIED_JOURNAL_SINCE);
  return typeof member !== "string" && !member.user.clerkId &&
    Number.isSafeInteger(since) && since > 0 && since <= Date.now() &&
    member.user._creationTime > since && member.user._creationTime <= Date.now();
}

export async function learningRequest(member: string | Member, resource: string, data?: unknown, timeout = 26000) {
  const userId = typeof member === "string" ? member : member.externalId;
  const body = JSON.stringify({ resource, data });
  const privateKey = createPrivateKey({
    key: Buffer.from(process.env.APPLIED_ISSUER_KEY!, "base64"),
    type: "pkcs8",
    format: "der",
  });
  const assertion = await new SignJWT({ body: digest(body), newMember: newLearningMember(member) })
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

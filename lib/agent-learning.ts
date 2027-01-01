import { hkdfSync, randomUUID } from "node:crypto";
import { CompactEncrypt, compactDecrypt } from "jose";
import { z } from "zod";
import { learningRequest, learnOrigin } from "./applied";
import type { Permissions } from "./agent-tools";

// The education service issues a separate, scoped agent credential. Keep it
// sealed at rest. Opening it requires both this server and the presented key.
function wrappingKey(token: string) {
  const secret = process.env.APPLIED_ISSUER_KEY;
  if (!secret) throw new Error("Learning service unavailable");
  return new Uint8Array(hkdfSync("sha256", Buffer.from(secret, "base64"), token, "reports.quest/agent/v1", 32));
}

export async function linkCurriculum(owner: string, name: string, scope: Permissions["curriculum"], token: string) {
  if (scope === "off") return;
  const label = name + " · Reports " + randomUUID().slice(0, 12);
  const key = wrappingKey(token);
  const grant = await learningRequest(owner, "keys", { label, scope });
  if (!grant.ok) throw new Error("Learning service unavailable");
  const issued = z.object({
    token: z.string().regex(/^edu_reports_[A-Za-z0-9_-]{43}$/),
    id: z.uuid().optional(),
  }).parse(await grant.json());
  let id = issued.id;
  // The original Applied IQ service returns only the credential on creation.
  // Resolve its management ID against the same owner's randomly labelled grants.
  if (!id) {
    const workspace = await learningRequest(owner, "workspace");
    if (!workspace.ok) throw new Error("Learning grants are unavailable");
    const { keys } = z.object({
      keys: z.array(z.object({ id: z.uuid(), label: z.string(), scope: z.string() })),
    }).parse(await workspace.json());
    const matches = keys.filter(k => k.label === label && k.scope === scope);
    if (matches.length !== 1) throw new Error("Could not confirm the learning grant");
    id = matches[0].id;
  }
  const wrapped = await new CompactEncrypt(new TextEncoder().encode(issued.token))
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" }).encrypt(key);
  return { id, wrapped };
}

export async function revokeCurriculum(owner: string, revoke: string) {
  const response = await learningRequest(owner, "keys", { revoke });
  if (!response.ok || !(await response.json()).revoked) throw new Error("Could not revoke learning grant");
}

export async function curriculumTool(token: string, wrapped: string, name: string, args: unknown) {
  const { plaintext } = await compactDecrypt(wrapped, wrappingKey(token), {
    keyManagementAlgorithms: ["dir"], contentEncryptionAlgorithms: ["A256GCM"],
  });
  const credential = new TextDecoder().decode(plaintext);
  // Use the agent API, never an owner assertion, for every learning operation.
  const response = await fetch(learnOrigin + "/api/tools", {
    method: "POST",
    body: JSON.stringify({ name, args }),
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + credential },
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(26000),
  });
  if (response.status === 401 || response.status === 403)
    return { error: "Curriculum access was revoked or expired. Reconnect from Reports." };
  if (response.status === 409) return { error: "The curriculum changed. Call get_workspace and check the latest revision before retrying." };
  if (response.status === 503) return { error: "Learning history is unavailable. Check the current revision before retrying a save." };
  if (!response.ok) return { error: "Applied IQ couldn’t complete that operation. Check the objective, evidence and revision." };
  return response.json();
}

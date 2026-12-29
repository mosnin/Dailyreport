import { createHash, randomBytes } from "node:crypto";
import { fetchMutation } from "convex/nextjs";
import { z } from "zod";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { connection } from "@/lib/private/operations";
import { currentAccount, hostedRecords } from "@/lib/auth-server";
import { newConnection } from "@/lib/agent-tools";
import { linkCurriculum, revokeCurriculum } from "@/lib/agent-learning";

export const maxDuration = 60;
function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function handle(request: Request) {
  const account = await currentAccount();
  if (!account || request.headers.get("x-reports-account") !== account.authId) return reply({ error: "Sign in to manage your connections." }, 401);
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return reply({ error: "Refresh Reports and try again." }, 403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply({ error: "Expected JSON." }, 415);
  const body = await request.json().catch(() => null);
  const auth = { token: account.token };
  if (request.method === "DELETE") {
    const input = z.strictObject({ id: z.string().min(1).max(64) }).safeParse(body);
    if (!input.success) return reply({ error: "Invalid connection." }, 400);
    let result;
    try {
      result = hostedRecords
        ? await connection<{curriculumId?:string}>(account.authId,"revoke",{id:input.data.id})
        : await fetchMutation(api.agentKeys.revoke, { id: input.data.id as Id<"agentKeys"> }, auth);
    } catch {
      return reply({ error: "Could not revoke this connection. Refresh and retry." }, 409);
    }
    if (result.curriculumId) {
      try {
        await revokeCurriculum(account.externalId, result.curriculumId);
      } catch {
        return reply({ revoked: true, warning: "Reports access revoked. Remove the matching grant under Applied IQ → Learning agents as well." });
      }
    }
    return reply({ revoked: true });
  }

  const input = newConnection.safeParse(body);
  if (!input.success) return reply({ error: "Enter an agent name and choose at least one permission." }, 400);
  const token = "rq_" + randomBytes(32).toString("base64url");
  const digest = createHash("sha256").update(token).digest("hex");
  const { label, access } = input.data;
  let curriculum;
  try {
    curriculum = await linkCurriculum(account.externalId, label, access.curriculum, token);
  } catch {
    return reply({ error: "Couldn’t connect Applied IQ. Check Applied IQ → Learning agents, or turn off curriculum access and try again." }, 503);
  }
  try {
    const fields={label,access,digest,curriculum};
    const id = hostedRecords
      ? await connection<string>(account.authId,"issue",fields)
      : await fetchMutation(api.agentKeys.issue, fields, auth);
    return reply({ id, token }, 201);
  } catch {
    if (curriculum) await revokeCurriculum(account.externalId, curriculum.id).catch(() => {});
    return reply({ error: "Couldn’t save this connection. Check the active keys and try again." }, 503);
  }
}
export { handle as POST, handle as DELETE };

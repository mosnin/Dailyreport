import { z } from "zod";
import { getSessionCookie } from "better-auth/cookies";
import { getIdentity } from "@/lib/private/identity";
import { queries, write } from "@/lib/private/operations";

export const runtime = "nodejs";
export const maxDuration = 60;
const call = z.strictObject({
  name: z
    .string()
    .regex(/^[a-zA-Z]+:[a-zA-Z0-9_]+$/)
    .max(110),
  args: z.record(z.string(), z.unknown()),
});
const requestBody = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("query"),
    calls: z.array(call).min(1).max(48),
  }),
  z.strictObject({ kind: z.literal("mutation"), call }),
  z.strictObject({ kind: z.literal("action"), call }),
]);
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function POST(req: Request) {
  if (process.env.NEXT_PUBLIC_REPORTS_BACKEND !== "private")
    return new Response(null, { status: 404 });
  if (!getSessionCookie(req.headers)) return reply(null, 401);
  if (
    req.headers.get("origin") !== new URL(process.env.SITE_URL!).origin ||
    req.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    return reply(null, 403);
  if (Number(req.headers.get("content-length")) > 1024 * 1024)
    return reply(null, 413);
  const raw = await req.text();
  if (raw.length > 1024 * 1024) return reply(null, 413);
  try {
    const user = await getIdentity(req.headers);
    if (!user || req.headers.get("x-reports-account") !== user.id)
      return reply(null, 401);
    const body = requestBody.safeParse(JSON.parse(raw));
    if (!body.success) return reply(null, 400);
    const input = body.data;
    const value =
      input.kind === "query"
        ? await queries(user.id, input.calls)
        : await write(user.id, input.call, input.kind);
    return reply({ value: value ?? null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!process.env.VERCEL && process.env.REPORTS_LOCAL_DATA)
      console.warn("Local operation", message.slice(0, 100));
    if (message.startsWith("Report changed."))
      return reply(
        { error: "The report changed. Check the latest entry." },
        409,
      );
    return reply(
      { error: "Could not complete that request. Refresh and retry." },
      400,
    );
  }
}

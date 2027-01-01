import { NextRequest } from "next/server";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { currentAccount, hostedRecords } from "@/lib/auth-server";
import { searchHistory } from "@/lib/private/operations";
import { learningRequest } from "@/lib/applied";
import { searchKnowledge } from "@/lib/knowledge-search";
import { dayInZone, reportZone } from "@/lib/progress";
import { combineMatches, findRecords, type Found } from "@/lib/find";

export const maxDuration = 45;
const reply = (body: Found | null, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie, X-Reports-Account" },
  });
async function knowledge(subject: NonNullable<Awaited<ReturnType<typeof currentAccount>>>, text: string, zone: string) {
  if (!process.env.APPLIED_ISSUER_KEY) return null;
  const result = await learningRequest(subject, "workspace", { name: "get_record", args: {} }, 7000);
  if (!result.ok) return null;
  const record = await result.json();
  return { hits: searchKnowledge(record, text, zone), historyPending: record.historyPending === true };
}

// A search phrase might itself contain journal material. Keep it out of
// navigation history, referrers, request URLs and the curriculum service.
export async function POST(req: NextRequest) {
  const account = await currentAccount();
  if (!account || req.headers.get("x-reports-account") !== account.authId) return reply(null, 401);
  if (req.headers.get("origin") !== req.nextUrl.origin) return reply(null, 403);
  if (req.headers.get("content-type")?.split(";")[0] !== "text/plain") return reply(null, 415);
  if (Number(req.headers.get("content-length")) > 2048) return reply(null, 413);
  const text = (await req.text()).trim();
  if (!text || text.length > 160) return reply(null, 400);
  const zone = reportZone(account.user.timezone, req.headers.get("x-reports-zone"));
  const today = dayInZone(Date.now(), zone);
  const userId = account.user._id;
  const [records, learning] = await Promise.all([
    (hostedRecords
      ? searchHistory(account.authId, userId, today, text)
      : findRecords(today, (through, first) =>
          fetchQuery(api.reports.findEntries, { userId, through, first, text }, { token: account.token }),
        )
    ).catch(() => null),
    knowledge(account, text, zone).catch(() => null),
  ]);
  if (!records && !learning) return reply(null, 503);
  const results = combineMatches(records, learning?.hits ?? null);
  if (learning?.historyPending) results.historyPending = true;
  return reply(results);
}

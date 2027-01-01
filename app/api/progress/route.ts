import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { currentAccount, hostedRecords } from "@/lib/auth-server";
import { activityHistory } from "@/lib/private/operations";
import { learningRequest } from "@/lib/applied";
import { learningProgress } from "@/lib/learning-progress";
import { dayInZone, reportZone, readHistory, type History } from "@/lib/progress";

export const maxDuration = 45;
const respond = (body: History | null, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie, X-Reports-Account" },
  });

async function assessments(subject: NonNullable<Awaited<ReturnType<typeof currentAccount>>>, zone: string, now: number) {
  if (!process.env.APPLIED_ISSUER_KEY) return null;
  try {
    const res = await learningRequest(subject, "workspace", { name: "get_record", args: {} }, 8000);
    if (!res.ok) return null;
    return learningProgress(await res.json(), zone, now);
  } catch {
    // An unavailable curriculum must not hide the user's report history.
    return null;
  }
}

export async function GET(request: Request) {
  const account = await currentAccount();
  if (!account || request.headers.get("x-reports-account") !== account.authId) return respond(null, 401);
  const now = Date.now();
  const zone = reportZone(account.user.timezone, request.headers.get("x-reports-zone"));
  const today = dayInZone(now, zone);
  const userId = account.user._id;
  try {
    const [records, learning] = await Promise.all([
      hostedRecords
        ? activityHistory(account.authId, userId, today)
        : readHistory(today, (through) =>
            fetchQuery(api.analytics.activity, { userId, through }, { token: account.token }),
          ),
      assessments(account, zone, now),
    ]);
    return respond({ today, records, learning });
  } catch {
    return respond(null, 503);
  }
}

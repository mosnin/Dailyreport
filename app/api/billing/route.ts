import { currentAccount } from "@/lib/auth-server";
import { billingOptions } from "@/lib/billing";
import { NextResponse } from "next/server";

const CREEM_API_URL = "https://api.creem.io/v1";

export async function POST(request: Request) {
  const account = await currentAccount();
  if (!account || request.headers.get("x-reports-account") !== account.authId) {
    return NextResponse.json({ error: "Sign in again to manage your plan." }, { status: 401 });
  }
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Reload Settings and try again." }, { status: 403 });
  }

  const apiKey = process.env.CREEM_API_KEY;
  if (!apiKey || !billingOptions().portal) return NextResponse.json({ error: "Billing is unavailable." }, { status: 503 });

  const { user } = account;

  if (!user?.creemCustomerId) {
    return NextResponse.json({ error: "This account has no linked billing profile." }, { status: 404 });
  }

  const res = await fetch(`${CREEM_API_URL}/customers/billing`, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ customer_id: user.creemCustomerId }),
  });

  if (!res.ok) {
    console.error("Billing portal unavailable", res.status);
    return NextResponse.json({ error: "We couldn’t open billing. Try again later." }, { status: 502 });
  }

  const data = (await res.json()) as { customer_portal_link: string };
  return NextResponse.json({ portalUrl: data.customer_portal_link });
}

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
  const productId = process.env.CREEM_PRODUCT_ID;
  if (!apiKey || !productId || !billingOptions().checkout) {
    return NextResponse.json({ error: "Billing is unavailable." }, { status: 503 });
  }

  const { email } = account.user;

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://www.reports.quest";

  const body: Record<string, unknown> = {
    product_id: productId,
    success_url: `${baseUrl}/settings?subscription=success`,
    metadata: { reportsUserId: account.user._id },
  };
  if (account.emailVerified && email) body.customer = { email };

  const res = await fetch(`${CREEM_API_URL}/checkouts`, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    console.error("Checkout unavailable", res.status);
    return NextResponse.json({ error: "We couldn’t open checkout. Try again later." }, { status: 502 });
  }

  const data = (await res.json()) as { checkout_url: string };
  return NextResponse.json({ checkoutUrl: data.checkout_url });
}

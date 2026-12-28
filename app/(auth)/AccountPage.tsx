import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { redirect } from "next/navigation";
import { emailReady } from "@/convex/delivery";
import { sessionToken, currentAccount, hostedRecords } from "@/lib/auth-server";
import { destination } from "@/lib/destination";
import { AccountForm } from "./AccountForm";

export type AccountParams = {
  searchParams: Promise<{ redirect_url?: string }>;
};

export async function AccountPage({
  signup,
  searchParams,
}: AccountParams & { signup: boolean }) {
  const params = await searchParams;
  const next = destination(params.redirect_url);
  const token = await sessionToken();
  if ((hostedRecords || token) && (await currentAccount())) redirect(next);
  const method = hostedRecords
    ? ("password" as const)
    : process.env.NEXT_PUBLIC_CONVEX_URL
      ? await fetchQuery(api.users.loginMethod).catch(
          () => "unavailable" as const,
        )
      : "unavailable";
  return (
    <AccountForm
      next={next}
      signup={signup}
      pending={!!token}
      method={method}
      codes={hostedRecords && emailReady()}
    />
  );
}

import { redirect } from "next/navigation";
import { sessionToken, currentAccount } from "@/lib/auth-server";
import { destination } from "@/lib/destination";
import { AccountForm } from "./AccountForm";

export type AccountParams = { searchParams: Promise<{ redirect_url?: string }> };

export async function AccountPage({ signup, searchParams }: AccountParams & { signup: boolean }) {
  const next = destination((await searchParams).redirect_url);
  const token = await sessionToken();
  if (token && await currentAccount()) redirect(next);
  return <AccountForm next={next} signup={signup} pending={!!token} />;
}

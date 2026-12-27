import { redirect } from "next/navigation";
import { destination } from "@/lib/destination";
import type { AccountParams } from "../AccountPage";

export default async function Page({ searchParams }: AccountParams) {
  const next = (await searchParams).redirect_url;
  redirect("/sign-in" + (next ? "?redirect_url=" + encodeURIComponent(destination(next)) : ""));
}

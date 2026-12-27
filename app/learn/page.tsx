import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { University } from "@/components/University";

export const metadata = { title: "Applied IQ · Curriculum", robots: { index: false, follow: false } };
export default async function Curriculum() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in?redirect_url=%2Flearn");
  return <University account={userId} />;
}

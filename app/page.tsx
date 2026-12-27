import { redirect } from "next/navigation";
import { sessionToken } from "@/lib/auth-server";
import { Welcome } from "@/components/welcome/Welcome";

export default async function Home() {
  if (await sessionToken()) redirect("/today");
  return <Welcome />;
}

import { requireAccount } from "@/lib/auth-server";
import { University } from "@/components/University";

export const metadata = { title: "Applied IQ · Curriculum", robots: { index: false, follow: false } };
export default async function Curriculum() {
  const { authId, token } = await requireAccount();
  return <University account={authId} token={token} />;
}

import { auth } from "@clerk/nextjs/server";
import { learnPage } from "@/lib/applied";

// A full document navigation keeps the two Next builds and their styles independent.
// Do not forward browser cookies to the public shell.
export async function GET() {
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn({ returnBackUrl: "/learn" });
  return learnPage();
}

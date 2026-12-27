import { marketingPage } from "@/lib/marketing";

export const dynamic = "force-static";

export function GET() {
  return marketingPage("connect");
}

import { learnPage } from "@/lib/applied";

// Sample data is built into this public document. Never request a learner record.
export function GET() {
  return learnPage(true);
}

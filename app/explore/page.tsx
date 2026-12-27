import type { Metadata } from "next";
import { Explore } from "@/components/workspace/Explore";

export const metadata: Metadata = {
  title: "Explore · reports.quest",
  description: "Try the sample day, arrange the workspace and explore the Applied IQ curriculum graph.",
};
export default function Page() {
  return <Explore />;
}

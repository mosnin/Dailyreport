import type { ReactNode } from "react";

export const metadata = { title: "Reports", robots: { index: false, follow: false } };

export default function LaunchLayout({ children }: { children: ReactNode }) {
  return children;
}

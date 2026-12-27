import Link from "next/link";
import { ReportsMark } from "@/components/ReportsMark";

export const metadata = { title: "Account · Reports", robots: { index: false, follow: false } };

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="accountAccess">
      {/* The root serves standalone HTML with its own React root. Use a document navigation. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="accountBrand"><ReportsMark /> Reports</a>
      {children}
      <div className="accountExamples">
        <Link prefetch={false} href="/explore/report">Sample report</Link>
        <Link prefetch={false} href="/explore">Sample curriculum</Link>
      </div>
    </main>
  );
}

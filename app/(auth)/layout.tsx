import Link from "next/link";
import { Layers3 } from "lucide-react";

export const metadata = { title: "Account · Reports", robots: { index: false, follow: false } };

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="accountAccess">
      <Link prefetch={false} href="/" className="accountBrand"><Layers3 size={25} /> Reports</Link>
      {children}
      <div className="accountExamples">
        <Link prefetch={false} href="/explore/report">Sample report</Link>
        <Link prefetch={false} href="/explore">Sample curriculum</Link>
      </div>
    </main>
  );
}

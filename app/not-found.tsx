import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-dvh grid place-items-center p-6">
      <div className="text-center space-y-4 max-w-sm">
        <h1 className="text-xl font-medium">Page not found</h1>
        <Link className="q-action min-h-11" href="/today">Go to Today</Link>
      </div>
    </main>
  );
}

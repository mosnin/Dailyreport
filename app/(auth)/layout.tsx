import Link from "next/link";
import { ClerkProvider } from "@clerk/nextjs";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/learn"
      signUpFallbackRedirectUrl="/learn"
      appearance={{
        variables: {
          colorBackground: "#000000",
          colorText: "#f2f2f2",
          colorTextSecondary: "#a6a6a6",
          colorPrimary: "#eeeeee",
          colorPrimaryForeground: "#000000",
          colorInputBackground: "#050505",
          colorInputText: "#eeeeee",
          colorNeutral: "#eeeeee",
          borderRadius: "4px",
          fontFamily: '"Inter Variable", Inter, sans-serif',
        },
        elements: {
          card: "border border-neutral-800 shadow-none",
          cardBox: "shadow-none",
          footer: "bg-black",
          formButtonPrimary: "bg-neutral-100 text-black",
          logoBox: "hidden",
        },
      }}
    >
      <main className="min-h-dvh bg-black px-3 py-10 flex items-center justify-center flex-col">
        <Link href="/" className="mb-6 font-medium tracking-tight text-base">
          Applied IQ
        </Link>
        {children}
        <a href="/explore" className="mt-6 text-xs text-neutral-400 hover:text-white">
          Explore the sample curriculum
        </a>
      </main>
    </ClerkProvider>
  );
}

import Link from "next/link";
import { ClerkProvider } from "@clerk/nextjs";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/today"
      signUpFallbackRedirectUrl="/today"
      localization={{
        signIn: {
          start: {
            title: "Sign in",
            titleCombined: "Sign in",
            subtitle: "Use your existing Reports account.",
            subtitleCombined: "Use your existing Reports account.",
          },
        },
        signUp: {
          start: {
            title: "Create your account",
            titleCombined: "Create your account",
            subtitle: "One account for your curriculum and daily reports.",
            subtitleCombined: "One account for your curriculum and daily reports.",
          },
        },
      }}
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
      }}
    >
      <main className="accountAccess min-h-dvh bg-black px-3 py-10 flex items-center justify-center flex-col">
        <Link href="/" className="mb-6 font-medium tracking-tight text-base hover:text-white">
          Applied IQ
        </Link>
        {children}
        <Link href="/explore" className="mt-6 text-xs text-neutral-400 hover:text-white">
          Explore the sample curriculum
        </Link>
      </main>
    </ClerkProvider>
  );
}

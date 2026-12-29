import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import { GeistMono as geistMono } from "geist/font/mono";
import "./globals.css";
import "./workspace.css";
import "./reports.css";
import "./shell.css";
import "./motion.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Toaster } from "@/components/ui/notifications";

export const metadata: Metadata = {
  title: "Reports · Daily reports, progress and Applied IQ",
  description: "Write your daily report, track progress and explore your curriculum with Applied IQ.",
  manifest: "/manifest.json",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/icon-192.png" }],
  },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Reports" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-mode="dark" className={`dark ${geistMono.variable} h-full antialiased`}
      style={{ colorScheme: "dark" }}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-background text-foreground">
        <ThemeProvider>
          {children}
          <Toaster />
        </ThemeProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');`,
          }}
        />
      </body>
    </html>
  );
}

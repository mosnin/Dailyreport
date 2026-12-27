"use client";

import { MotionConfig } from "motion/react";
import { useStillBackground } from "@/hooks/useBackdropMotion";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const still = useStillBackground();
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      forcedTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      <MotionConfig reducedMotion={still ? "always" : "user"}>{children}</MotionConfig>
    </NextThemesProvider>
  );
}

"use client";

import { useLayoutEffect } from "react";
import { instant, settle } from "@/lib/motion";
import { MotionConfig } from "motion/react";
import { useMotionOff } from "@/hooks/useInterfaceMotion";
import { ThemeProvider as NextThemesProvider } from "next-themes";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const still = useMotionOff();
  useLayoutEffect(() => {
    document.documentElement.dataset.motion = still ? "still" : "full";
  }, [still]);
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      forcedTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      <MotionConfig reducedMotion={still ? "always" : "never"} transition={still ? instant : settle}>
        {children}
      </MotionConfig>
    </NextThemesProvider>
  );
}

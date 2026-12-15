"use client";
import { MotionConfig } from "motion/react";
import { ThemeProvider } from "next-themes";
import { Tooltip } from "radix-ui";
import { Toaster } from "sonner";

export function Providers({ nonce, children }: { nonce?: string; children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange nonce={nonce}>
      <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 320, damping: 34 }}>
        <Tooltip.Provider delayDuration={350}>{children}</Tooltip.Provider>
      </MotionConfig>
      <Toaster
        position="top-center"
        toastOptions={{
          unstyled: true,
          classNames: {
            toast: "glass-strong flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm text-ink",
            error: "[&_[data-icon]]:text-bad",
            success: "[&_[data-icon]]:text-ok",
          },
        }}
      />
    </ThemeProvider>
  );
}

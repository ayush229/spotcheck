"use client";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "./button";

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      className={className}
      aria-label="Switch between light and dark"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Sun className="size-5 rotate-0 scale-100 transition-transform duration-500 ease-out-quint dark:-rotate-90 dark:scale-0" aria-hidden />
      <Moon className="absolute size-5 rotate-90 scale-0 transition-transform duration-500 ease-out-quint dark:rotate-0 dark:scale-100" aria-hidden />
    </Button>
  );
}

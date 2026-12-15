"use client";
import { LogOut, Plus, Settings } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Logo, Mark } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";

const NAV = [
  { href: "/app", label: "Reviews", match: /^\/app($|\/reviews)/ },
  { href: "/app/practice", label: "Practice", match: /^\/app\/practice/ },
];

export function AppHeader({ name, email }: { name: string; email: string }) {
  const path = usePathname();
  const router = useRouter();
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const item = "flex h-11 items-center gap-2.5 rounded-xl px-3 outline-none data-highlighted:bg-fill-strong cursor-pointer";
  return (
    <header className="no-print sticky top-0 z-30 px-3 pt-3 sm:px-5">
      <div className="glass-strong mx-auto flex h-14 max-w-[86rem] items-center gap-1 rounded-[1.25rem] pr-2 pl-3.5 sm:gap-2">
        <Link href="/app" aria-label="Spotcheck, all reviews" className="mr-1 rounded-lg sm:mr-4">
          <Logo className="max-sm:hidden" />
          <Mark className="sm:hidden" />
        </Link>
        <nav className="flex grow items-center" aria-label="Main">
          {NAV.map(({ href, label, match }) => {
            const on = match.test(path);
            return (
              <Link
                key={href}
                href={href}
                aria-current={on ? "page" : undefined}
                className={cn("relative rounded-xl px-3 py-2 text-[0.95rem] font-medium transition-colors", on ? "text-ink" : "text-ink-2 hover:text-ink")}
              >
                {on && <motion.span layoutId="nav" className="absolute inset-0 rounded-xl bg-fill-strong" />}
                <span className="relative">{label}</span>
              </Link>
            );
          })}
        </nav>
        <Button asChild size="sm" className="max-sm:size-10 max-sm:p-0">
          <Link href="/app/new" aria-label="New review">
            <Plus className="size-4.5" aria-hidden />
            <span className="max-sm:hidden">New review</span>
          </Link>
        </Button>
        <ThemeToggle className="max-sm:size-10" />
        <DropdownMenu.Root>
          <DropdownMenu.Trigger
            aria-label="Your account"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_oklab,var(--clay)_24%,var(--paper))] text-sm font-semibold text-clay-ink transition-transform active:scale-95"
          >
            {initials || "?"}
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={14}
              className="glass-strong z-40 w-64 origin-top-right rounded-2xl p-1.5 data-[state=open]:animate-[pop_180ms_cubic-bezier(0.22,1,0.36,1)]"
            >
              <div className="px-3 py-2.5">
                <p className="truncate font-medium">{name}</p>
                <p className="truncate text-sm text-ink-2">{email}</p>
              </div>
              <DropdownMenu.Separator className="mx-2 my-1 h-px bg-line" />
              <DropdownMenu.Item asChild className={item}>
                <Link href="/app/settings"><Settings className="size-4.5 text-ink-2" aria-hidden /> Settings</Link>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                className={item}
                onSelect={async () => {
                  await authClient.signOut();
                  router.push("/");
                  router.refresh();
                }}
              >
                <LogOut className="size-4.5 text-ink-2" aria-hidden /> Sign out
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}

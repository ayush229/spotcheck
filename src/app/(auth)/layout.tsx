import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col px-4 pb-10">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between py-4 sm:px-2">
        <Link href="/" className="rounded-lg">
          <Logo />
        </Link>
        <ThemeToggle />
      </header>
      <main className="glass-strong m-auto w-full max-w-[27rem] rounded-[2rem] p-6 sm:p-9">{children}</main>
    </div>
  );
}

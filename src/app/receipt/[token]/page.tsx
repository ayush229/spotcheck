import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Receipt } from "@/components/review/receipt";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getSharedReceipt } from "@/lib/server/queries";

export const metadata: Metadata = {
  title: "Review receipt",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function SharedReceiptPage({ params }: { params: Promise<{ token: string }> }) {
  const data = await getSharedReceipt((await params).token);
  if (!data) notFound();
  return (
    <main className="mx-auto max-w-3xl px-4 pt-6 pb-20 sm:px-6">
      <div className="no-print mb-6 flex items-center justify-between">
        <Link href="/" className="rounded-lg">
          <Logo />
        </Link>
        <ThemeToggle />
      </div>
      <Receipt data={data} />
    </main>
  );
}

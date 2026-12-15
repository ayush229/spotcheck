import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Mark } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <main className="grid min-h-[80dvh] place-items-center px-6 text-center">
      <div>
        <Mark className="mx-auto size-14" />
        <h1 className="mt-6 font-serif text-4xl tracking-[-0.02em]">There’s nothing at this address</h1>
        <p className="mx-auto mt-3 max-w-sm text-ink-2">It may have been deleted, or its link switched off.</p>
        <Button asChild className="mt-7">
          <Link href="/">Go to the home page</Link>
        </Button>
      </div>
    </main>
  );
}

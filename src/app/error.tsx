"use client";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-[80dvh] place-items-center px-6 text-center">
      <div>
        <h1 className="font-serif text-4xl tracking-[-0.02em]">This page didn’t load</h1>
        <p className="mx-auto mt-3 max-w-sm text-ink-2">Your work is saved. Try loading it again.</p>
        <Button className="mt-7" onClick={reset}>Try again</Button>
      </div>
    </main>
  );
}

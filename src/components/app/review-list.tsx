"use client";
import { MoreHorizontal, Plus, Search, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { inputClass } from "@/components/ui/field";
import { FileIcon } from "@/components/ui/file-icon";
import { cn } from "@/lib/cn";
import { deleteReview } from "@/lib/server/actions";
import type { Habits, ReviewListItem } from "@/lib/server/queries";

const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

function state(r: ReviewListItem): { text: string; tone: string } {
  if (r.status === "failed") return { text: "Didn’t finish", tone: "text-bad" };
  if (r.status !== "ready") return { text: "Reading now", tone: "text-clay-ink" };
  if (r.signed) return { text: "Signed off", tone: "text-ok" };
  if (r.mode === "preflight") return { text: "Your draft", tone: "text-ink-2" };
  if (r.toCheck === 0) return { text: "Nothing to check", tone: "text-ok" };
  if (r.decided > 0) return { text: `${r.decided} decided`, tone: "text-ink-2" };
  return { text: `${r.toCheck} to check`, tone: "text-ink" };
}

export function ReviewList({ reviews, habits }: { reviews: ReviewListItem[]; habits: Habits }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [removing, setRemoving] = useState<ReviewListItem | null>(null);
  const [busy, setBusy] = useState(false);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? reviews.filter((r) => `${r.title} ${r.author ?? ""}`.toLowerCase().includes(q)) : reviews;
  }, [reviews, query]);

  const working = reviews.some((r) => r.status === "queued" || r.status === "running");
  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(timer);
  }, [working, router]);

  const facts = [
    habits.claimsChecked > 0 && `You’ve checked ${habits.claimsChecked} ${habits.claimsChecked === 1 ? "claim" : "claims"}.`,
    habits.gutAccuracy !== null && `Your first call matches the evidence ${Math.round(habits.gutAccuracy * 100)}% of the time.`,
    habits.catchRate !== null && `In practice you catch ${Math.round(habits.catchRate * 100)}% of planted mistakes.`,
  ].filter(Boolean);

  return (
    <main className="mx-auto max-w-5xl px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="max-w-xl">
          <h1 className="font-serif text-[2.4rem] leading-none tracking-[-0.025em] sm:text-5xl">Reviews</h1>
          {facts.length > 0 && <p className="mt-3 text-ink-2">{facts.join(" ")}</p>}
        </div>
        {reviews.length > 5 && (
          <label className="relative w-full sm:w-64">
            <span className="sr-only">Search reviews</span>
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-ink-3" aria-hidden />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title or author" className={cn(inputClass, "h-11 pl-10")} />
          </label>
        )}
      </div>

      {reviews.length > 0 && (
        <ul className="glass mt-8 divide-y divide-line overflow-hidden rounded-[1.75rem]">
          <AnimatePresence initial={false}>
            {shown.map((r) => {
              const s = state(r);
              return (
                <motion.li key={r.id} layout="position" exit={{ opacity: 0, height: 0 }} className="group relative">
                  <Link href={`/app/reviews/${r.id}`} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 py-4 pr-14 pl-4 transition-colors hover:bg-fill focus-visible:outline-offset-[-3px] sm:grid-cols-[auto_minmax(0,1fr)_11rem_7.5rem] sm:pl-5">
                    <FileIcon kind={r.kind} />
                    <span className="min-w-0">
                      <span className="block truncate text-[1.05rem] font-medium">{r.title}</span>
                      <span className="block truncate text-sm text-ink-2">
                        {[r.isSample ? "Example" : null, r.author, day.format(new Date(r.createdAt))].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <HeatStrip heat={r.heat} running={r.status === "running" || r.status === "queued"} />
                    <span className={cn("text-sm font-medium sm:text-right", s.tone)}>{s.text}</span>
                  </Link>
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <Button variant="ghost" size="icon" className="absolute top-3.5 right-2 sm:top-1/2 sm:-translate-y-1/2" aria-label={`Options for ${r.title}`}>
                        <MoreHorizontal className="size-5" aria-hidden />
                      </Button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content align="end" className="glass-strong z-40 rounded-2xl p-1.5 data-[state=open]:animate-[pop_180ms_cubic-bezier(0.22,1,0.36,1)]">
                        <DropdownMenu.Item onSelect={() => setRemoving(r)} className="flex h-11 cursor-pointer items-center gap-2.5 rounded-xl px-3 pr-6 text-bad outline-none data-highlighted:bg-fill-strong">
                          <Trash2 className="size-4.5" aria-hidden /> Delete
                        </DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                </motion.li>
              );
            })}
          </AnimatePresence>
          {shown.length === 0 && <li className="px-5 py-10 text-center text-ink-2">No reviews match “{query}”.</li>}
        </ul>
      )}

      {reviews.every((r) => r.isSample) && (
        <div className="mt-14 max-w-xl sm:mt-20">
          <h2 className="font-serif text-[2rem] leading-tight tracking-[-0.02em]">What landed in your inbox?</h2>
          <p className="mt-2.5 text-lg text-ink-2">
            {reviews.length > 0 && "The example above shows how a finished review looks. "}
            Add a document someone sent you and get back the few sentences worth your time.
          </p>
          <Button asChild size="lg" className="mt-6">
            <Link href="/app/new"><Plus className="size-5" aria-hidden /> Review a document</Link>
          </Button>
        </div>
      )}

      <Dialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Delete this review?"
        description={`“${removing?.title ?? ""}” and its sources, decisions and receipt will be gone for good.`}
      >
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="soft" onClick={() => setRemoving(null)}>Keep it</Button>
          <Button
            variant="danger"
            busy={busy}
            onClick={async () => {
              setBusy(true);
              const result = await deleteReview(removing!.id);
              setBusy(false);
              if (!result.ok) return void toast.error(result.error);
              setRemoving(null);
              router.refresh();
            }}
          >
            Delete
          </Button>
        </div>
      </Dialog>
    </main>
  );
}

/** The whole document at a glance: one bar per claim, taller where it needs attention. */
function HeatStrip({ heat, running }: { heat: number[]; running: boolean }) {
  if (!heat.length) {
    return <span className={cn("h-1 rounded-full bg-fill-strong max-sm:col-start-2", running && "animate-pulse bg-clay/50")} />;
  }
  return (
    <span className="flex h-8 items-end gap-[3px] max-sm:col-start-2" role="img" aria-label="Where attention is needed, from start to end">
      {heat.map((h, i) => (
        <i
          key={i}
          className="max-w-2 min-w-[2px] grow rounded-full bg-clay"
          style={{ height: `${14 + h * 86}%`, opacity: 0.22 + h * 0.78 }}
        />
      ))}
    </span>
  );
}

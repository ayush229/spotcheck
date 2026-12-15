"use client";
import { ArrowRight, FileUp, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ACCEPT } from "@/lib/limits";
import { createDrill } from "@/lib/server/actions";
import type { DrillListItem } from "@/lib/server/queries";
import { readFile } from "./upload";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function PracticeHome({
  docs, drills, connected,
}: {
  docs: { slug: string; title: string; kind: string; words: number }[];
  drills: DrillListItem[];
  connected: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const finished = drills.filter((d) => d.finished);

  const start = async (key: string, make: () => Promise<Parameters<typeof createDrill>[0]>) => {
    setBusy(key);
    try {
      const result = await createDrill(await make());
      if (result.ok) return router.push(`/app/practice/${result.data.id}`);
      toast.error(result.error);
    } catch (error) {
      toast.error((error as Error).message);
    }
    setBusy(null);
  };

  const startOwn = (file: File | undefined) => {
    if (!file) return;
    void start("own", async () => {
      const read = await readFile(file);
      return { title: read.name.replace(/\.\w+$/, ""), content: read.content };
    });
  };

  return (
    <main className="mx-auto max-w-5xl px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
      <h1 className="max-w-2xl font-serif text-[2.4rem] leading-[1.04] tracking-[-0.025em] sm:text-5xl">
        Are you reviewing, or rubber-stamping?
      </h1>
      <p className="mt-4 max-w-xl text-lg text-ink-2">
        We’ve changed a few facts in each of these. Read one, mark the sentences that look wrong,
        and see how many you caught.
      </p>

      <ul className="glass mt-9 divide-y divide-line overflow-hidden rounded-[1.75rem]">
        {docs.map((d) => (
          <li key={d.slug}>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => start(d.slug, async () => ({ slug: d.slug }))}
              className="group flex w-full items-center gap-4 px-5 py-5 text-left transition-colors hover:bg-fill disabled:opacity-60 sm:px-6"
            >
              <span className="min-w-0 grow">
                <span className="block font-serif text-[1.35rem] leading-tight tracking-[-0.01em]">
                  {d.title}
                </span>
                <span className="mt-1 block text-sm text-ink-2">
                  {d.kind}, about {Math.max(1, Math.round(d.words / 200))} min to read
                </span>
              </span>
              {busy === d.slug ? (
                <Loader2 className="size-5 animate-spin text-clay" aria-label="Preparing" />
              ) : (
                <ArrowRight
                  className="size-5 text-ink-3 transition-transform duration-300 ease-out-quint group-hover:translate-x-1 group-hover:text-clay"
                  aria-hidden
                />
              )}
            </button>
          </li>
        ))}
        <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
          <span className="min-w-0 grow basis-64">
            <span className="block font-medium">Use your own document</span>
            <span className="block text-sm text-ink-2">
              Claude hides the mistakes in a copy. Your original stays as it is.
            </span>
          </span>
          {connected ? (
            <Button
              variant="soft"
              busy={busy === "own"}
              disabled={busy !== null}
              onClick={() => input.current?.click()}
            >
              <FileUp className="size-4.5" aria-hidden /> Choose a file
            </Button>
          ) : (
            <Button asChild variant="soft">
              <Link href="/app/settings#claude">Connect Claude</Link>
            </Button>
          )}
          <input
            ref={input}
            type="file"
            accept={ACCEPT}
            hidden
            onChange={(e) => {
              startOwn(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </li>
      </ul>

      {finished.length > 0 && (
        <section className="mt-12">
          <h2 className="font-serif text-2xl tracking-[-0.01em]">Your runs</h2>
          <ul className="mt-3 divide-y divide-line">
            {finished.map((d) => (
              <li key={d.id}>
                <Link
                  href={`/app/practice/${d.id}`}
                  className="-mx-3 flex items-center gap-4 rounded-2xl px-3 py-3.5 transition-colors hover:bg-fill"
                >
                  <span className="min-w-0 grow truncate font-medium">{d.title}</span>
                  <span
                    className="flex gap-1.5"
                    role="img"
                    aria-label={`Caught ${d.caught} of ${d.planted}`}
                  >
                    {Array.from({ length: d.planted }, (_, i) => (
                      <i
                        key={i}
                        className={`size-3 rounded-full ${i < (d.caught ?? 0) ? "bg-ok" : "shadow-[inset_0_0_0_1.5px_var(--bad)]"}`}
                      />
                    ))}
                  </span>
                  <span className="w-12 text-right text-sm text-ink-2 tabular-nums">
                    {clock(d.seconds ?? 0)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

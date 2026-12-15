"use client";
import { ArrowLeft } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { toBlocks, toSentences } from "@/lib/review/blocks";
import { submitDrill } from "@/lib/server/actions";
import type { DrillDetail } from "@/lib/server/queries";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

type Result = NonNullable<DrillDetail["result"]>;

function headline({ caught, plants }: Result) {
  if (caught === plants.length) return `You caught all ${plants.length}.`;
  if (caught === 0) return `All ${plants.length} got past you.`;
  return `You caught ${caught} of ${plants.length}.`;
}

export function Drill({ drill }: { drill: DrillDetail }) {
  const router = useRouter();
  const { content, result } = drill;
  const [flags, setFlags] = useState<Set<number>>(() => new Set(result?.flags.map((f) => f.start)));
  const [seconds, setSeconds] = useState(result?.seconds ?? 0);
  const [busy, setBusy] = useState(false);
  const blocks = useMemo(
    () => toBlocks(content).map((block) => ({ block, sentences: toSentences(content, block) })),
    [content],
  );

  useEffect(() => {
    if (result) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [result]);

  const toggle = (start: number) =>
    setFlags((all) => {
      const next = new Set(all);
      if (!next.delete(start)) next.add(start);
      return next;
    });

  const submit = async () => {
    setBusy(true);
    const spans = blocks.flatMap((b) => b.sentences).filter((s) => flags.has(s.start));
    const outcome = await submitDrill(drill.id, { flags: spans, seconds });
    if (outcome.ok) {
      router.refresh();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else toast.error(outcome.error);
    setBusy(false);
  };

  const toneOf = (start: number, end: number) => {
    const flagged = flags.has(start);
    if (!result) {
      return flagged
        ? "bg-[color-mix(in_oklab,var(--clay)_38%,transparent)] shadow-[inset_0_-2px_0_var(--clay)]"
        : "hover:bg-fill-strong";
    }
    const planted = result.plants.some((p) => start < p.end && end > p.start);
    if (planted) {
      return flagged
        ? "bg-[color-mix(in_oklab,var(--ok)_24%,transparent)]"
        : "bg-[color-mix(in_oklab,var(--bad)_24%,transparent)]";
    }
    return flagged ? "underline decoration-dotted decoration-2 underline-offset-4" : "";
  };

  return (
    <main className="mx-auto max-w-3xl px-4 pt-6 pb-10 sm:px-6">
      <div className="mb-5 flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" className="-ml-2">
          <Link href="/app/practice" aria-label="Back to practice">
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
        </Button>
        <p className="grow text-ink-2">
          {result ? "Your result" : "Select any sentence that can’t be right."}
        </p>
      </div>

      {result && (
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass mb-6 rounded-[1.75rem] p-6 sm:p-8"
        >
          <h1 className="font-serif text-[2.1rem] leading-tight tracking-[-0.02em] sm:text-[2.6rem]">
            {headline(result)}
          </h1>
          <p className="mt-2 text-ink-2">
            It took you {clock(result.seconds)}.
            {result.falseAlarms > 0 &&
              ` You also marked ${result.falseAlarms} ${result.falseAlarms === 1 ? "sentence that was" : "sentences that were"} fine.`}
          </p>
          <ol className="mt-6 space-y-4">
            {result.plants.map((p, i) => {
              const hit = result.flags.some((f) => f.start < p.end && f.end > p.start);
              return (
                <motion.li
                  key={p.start}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 + i * 0.1 }}
                  className="border-t border-line pt-4"
                >
                  <p className="font-serif text-[1.12rem] leading-snug">
                    <del className="text-bad decoration-[1.5px]">{p.altered}</del>{" "}
                    <ins className="text-ok no-underline">{p.original}</ins>
                  </p>
                  <p className="mt-1.5 text-ink-2">
                    <span className={`font-medium ${hit ? "text-ok" : "text-bad"}`}>
                      {hit ? "Caught." : "Missed."}
                    </span>{" "}
                    {p.why}
                  </p>
                </motion.li>
              );
            })}
          </ol>
          <Button asChild className="mt-7">
            <Link href="/app/practice">Try another</Link>
          </Button>
        </motion.section>
      )}

      <article className="sheet rounded-[1.75rem] px-5 py-8 sm:px-12 sm:py-12">
        <div className="font-serif text-[1.14rem] leading-[1.72]">
          {blocks.map(({ block, sentences }) => {
            const text = content.slice(block.start, block.end);
            if (block.kind === "title") {
              return (
                <h2
                  key={block.start}
                  className="mb-5 text-[2rem] leading-[1.14] font-medium tracking-[-0.018em] sm:text-[2.45rem]"
                >
                  {text}
                </h2>
              );
            }
            if (block.kind === "heading") {
              return (
                <h3 key={block.start} className="mt-8 mb-2 text-[1.32rem] font-semibold">
                  {text}
                </h3>
              );
            }
            return (
              <p key={block.start} className="my-4">
                {sentences.map((s) => {
                  const shape = `rounded-md box-decoration-clone px-0.5 py-0.5 transition-colors duration-200 ${toneOf(s.start, s.end)}`;
                  const body = content.slice(s.start, s.end);
                  return (
                    <span key={s.start}>
                      {result ? (
                        <span className={shape}>{body}</span>
                      ) : (
                        <span
                          role="checkbox"
                          aria-checked={flags.has(s.start)}
                          tabIndex={0}
                          className={`cursor-pointer ${shape}`}
                          onClick={() => toggle(s.start)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggle(s.start);
                            }
                          }}
                        >
                          {body}
                        </span>
                      )}{" "}
                    </span>
                  );
                })}
              </p>
            );
          })}
        </div>
      </article>

      {!result && (
        <motion.div
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="glass-strong sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 mx-auto mt-6 flex max-w-md items-center justify-between gap-4 rounded-[1.5rem] py-2.5 pr-2.5 pl-5"
        >
          <span className="font-serif text-xl tabular-nums" aria-label="Time taken">
            {clock(seconds)}
          </span>
          <span className="text-ink-2" aria-live="polite">
            {flags.size} marked
          </span>
          <Button busy={busy} disabled={flags.size === 0} onClick={submit}>
            See the answers
          </Button>
        </motion.div>
      )}
    </main>
  );
}

"use client";
import {
  ArrowLeft, ChevronLeft, ChevronRight, Copy, FileText, ListChecks, MessageSquareText, Network, Square, Users, Volume2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useSpeech, type Line } from "@/components/voice/use-speech";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FileIcon } from "@/components/ui/file-icon";
import { planReview, readerCost } from "@/lib/review/budget";
import { cn } from "@/lib/cn";
import { useDesktop } from "@/lib/use-desktop";
import type { LiveReview, ReviewDetail } from "@/lib/review/types";
import { retryReview, updateClaim, updateReview } from "@/lib/server/actions";
import { BudgetDock } from "./budget-dock";
import { Checklist } from "./checklist";
import { ClaimPanel, type ClaimEdit } from "./claim-panel";
import { DocumentView } from "./document-view";
import { MapView } from "./map-view";
import { PanelView } from "./panel-view";
import { ProgressCard } from "./progress-card";
import { ReplyView } from "./reply-view";
import { SignOff } from "./sign-off";

type Tab = "document" | "checklist" | "map" | "panel" | "reply" | "short";

/** Follows an analysis as it runs. The server sends the whole state on every change. */
function useLive(review: ReviewDetail): LiveReview {
  const [live, setLive] = useState<LiveReview>(review);
  const [from, setFrom] = useState(review);
  if (from !== review) {
    setFrom(review);
    setLive(review);
  }
  const active = live.status === "queued" || live.status === "running";
  useEffect(() => {
    if (!active) return;
    const source = new EventSource(`/api/reviews/${review.id}/stream`);
    source.onmessage = (event) => setLive(JSON.parse(event.data) as LiveReview);
    source.addEventListener("end", () => source.close());
    return () => source.close();
  }, [active, review.id]);
  return live;
}

export function Workspace({
  review, commitFirst, viewerName,
}: {
  review: ReviewDetail;
  commitFirst: boolean;
  viewerName: string;
}) {
  const router = useRouter();
  const desktop = useDesktop();
  const live = useLive(review);
  const [edits, setEdits] = useState<Record<string, ClaimEdit>>({});
  const [minutes, setMinutes] = useState(review.budgetMinutes);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(review.mode === "preflight" ? "short" : "checklist");
  const [mobileTab, setMobileTab] = useState<Tab>("document");
  const [signing, setSigning] = useState(false);

  const signed = review.signedAt !== null;
  const ready = live.status === "ready";
  const running = live.status === "queued" || live.status === "running";
  const preflight = review.mode === "preflight";
  const holdBack = commitFirst && !signed && !preflight;

  const claims = useMemo(
    () => live.claims.map((c) => (edits[c.id] ? { ...c, ...edits[c.id] } : c)),
    [live.claims, edits],
  );
  const plan = useMemo(() => planReview(claims, minutes), [claims, minutes]);
  const picks = useMemo(() => new Set(plan.picks), [plan]);
  const selected = claims.find((c) => c.id === selectedId) ?? null;
  const questions = claims.filter((c) => c.decision === "question").length;

  const edit = useCallback(
    async (id: string, patch: ClaimEdit) => {
      setEdits((all) => ({ ...all, [id]: { ...all[id], ...patch } }));
      const { revealed, ...rest } = patch;
      const result = await updateClaim(review.id, id, { ...rest, ...(revealed ? { reveal: true } : {}) });
      if (!result.ok) {
        toast.error(result.error);
        setEdits((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id)));
        router.refresh();
      }
    },
    [review.id, router],
  );

  const speech = useSpeech(setSelectedId);
  const listen = () => {
    if (speech.speaking) return speech.stop();
    const byId = new Map(claims.map((c) => [c.id, c]));
    const n = plan.picks.length;
    const lines: Line[] = [
      { text: `${live.title}. ${live.summary ?? ""}` },
      {
        text: n
          ? `In ${minutes} ${minutes === 1 ? "minute" : "minutes"}, check ${n === 1 ? "one claim" : `these ${n} claims`}.`
          : "Nothing in it needs checking.",
      },
      ...plan.picks.flatMap((id, i) => {
        const c = byId.get(id);
        return c ? [{ claimId: id, text: `Number ${i + 1}. ${c.statement} ${c.stakesReason} ${c.checkHint}` }] : [];
      }),
    ];
    speech.speak(lines);
  };

  // Walks the plan in order of urgency, then carries on into what was left out.
  const order = useMemo(() => [...plan.picks, ...plan.overflow], [plan]);
  const step = useCallback(
    (by: number) => {
      if (!order.length) return;
      setSelectedId((current) => {
        const i = current ? order.indexOf(current) : -1;
        return order[i < 0 ? 0 : (i + by + order.length) % order.length];
      });
    },
    [order],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (document.querySelector("[role=dialog]") && desktop) return;
      if (e.key === "j") step(1);
      else if (e.key === "k") step(-1);
      else if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, desktop]);

  // Counts time only while the page is in front of someone who is doing something.
  const lastActive = useRef(0);
  useEffect(() => {
    if (!ready || signed) return;
    const touch = () => (lastActive.current = Date.now());
    touch();
    const events = ["pointermove", "keydown", "scroll", "touchstart"] as const;
    events.forEach((name) => window.addEventListener(name, touch, { passive: true }));
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - lastActive.current < 60_000) {
        void updateReview(review.id, { addSeconds: 15 });
      }
    }, 15_000);
    return () => {
      events.forEach((name) => window.removeEventListener(name, touch));
      clearInterval(timer);
    };
  }, [ready, signed, review.id]);

  const tabs: { value: Tab; label: string; icon: typeof FileText; count?: number }[] = [
    ...(desktop ? [] : [{ value: "document" as const, label: "Document", icon: FileText }]),
    ...(preflight ? [{ value: "short" as const, label: "One page", icon: FileText }] : []),
    { value: "checklist", label: "Checklist", icon: ListChecks },
    { value: "map", label: "Map", icon: Network },
    { value: "panel", label: "Panel", icon: Users },
    ...(preflight
      ? []
      : [{ value: "reply" as const, label: "Reply", icon: MessageSquareText, count: questions }]),
  ];
  const current = desktop ? (tab === "document" ? "checklist" : tab) : mobileTab;
  const choose = (value: Tab) => {
    setSelectedId(null);
    if (desktop) setTab(value);
    else {
      setMobileTab(value);
      window.scrollTo({ top: 0 });
    }
  };

  const claimCard = selected && (
    <ClaimPanel
      key={selected.id}
      claim={selected}
      claims={claims}
      sources={review.sources}
      commitFirst={holdBack}
      locked={signed}
      onEdit={(patch) => edit(selected.id, patch)}
      onSelect={setSelectedId}
    />
  );

  const view = (value: Tab) => {
    switch (value) {
      case "map":
        return <MapView claims={claims} scores={plan.scores} onSelect={setSelectedId} showVerdicts={!holdBack} dense />;
      case "panel":
        return (
          <PanelView
            panel={live.panel}
            claims={claims}
            gated={holdBack && !claims.some((c) => c.revealed)}
            running={running}
            onSelect={setSelectedId}
          />
        );
      case "reply":
        return <ReplyView claims={claims} title={live.title} author={review.author} sender={viewerName} />;
      case "short":
        return <ShortVersion live={live} wordCount={review.wordCount} running={running} />;
      default:
        return running ? (
          <ProgressCard progress={live.progress} mode={review.mode} hasSources={review.sources.length > 0} />
        ) : (
          <Checklist
            claims={claims}
            plan={plan}
            minutes={minutes}
            showVerdicts={!holdBack}
            missing={live.missing}
            onSelect={setSelectedId}
          />
        );
    }
  };

  const dock = claims.length > 0 && !running && (
    <motion.div
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 mx-auto mt-6 w-full max-w-xl"
    >
      <BudgetDock
        minutes={minutes}
        onChange={setMinutes}
        onCommit={(value) => !signed && void updateReview(review.id, { budgetMinutes: value })}
        plan={plan}
        total={claims.length}
      >
        {speech.supported && (
          <Button
            variant="soft"
            size="icon"
            onClick={listen}
            aria-label={speech.speaking ? "Stop reading aloud" : "Read the checklist aloud"}
            title={speech.speaking ? "Stop" : "Listen"}
          >
            {speech.speaking ? <Square className="size-4 fill-current" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
          </Button>
        )}
      </BudgetDock>
    </motion.div>
  );

  return (
    <div className="mx-auto max-w-[88rem] px-4 pt-5 pb-10 sm:px-6">
      <header className="mb-5 flex items-center gap-x-2 sm:gap-x-4">
        <Button asChild variant="ghost" size="icon" className="-ml-2">
          <Link href="/app" aria-label="Back to all reviews"><ArrowLeft className="size-5" aria-hidden /></Link>
        </Button>
        <FileIcon kind={review.contentKind} className="max-sm:hidden" />
        <div className="min-w-0 grow">
          <p className="truncate font-serif text-xl leading-tight tracking-[-0.01em]">{live.title}</p>
          <p className="truncate text-sm text-ink-2">
            {[
              review.author && `From ${review.author}`,
              `${review.wordCount.toLocaleString("en-US")} words`,
              review.sources.length
                ? `${review.sources.length} ${review.sources.length === 1 ? "source" : "sources"}`
                : "no sources",
            ].filter(Boolean).join(" · ")}
          </p>
        </div>
        {!preflight &&
          (signed ? (
            <Button asChild variant="glass">
              <Link href={`/app/reviews/${review.id}/receipt`}>View receipt</Link>
            </Button>
          ) : (
            <Button disabled={!ready} onClick={() => setSigning(true)}>Sign off</Button>
          ))}
      </header>

      {live.status === "failed" && (
        <div className="glass mb-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4 sm:px-5" role="alert">
          <p className="min-w-0 grow basis-72">
            <span className="font-semibold">The review didn’t finish.</span>{" "}
            <span className="text-ink-2">{live.error}</span>
          </p>
          <div className="flex gap-2">
            <Button asChild variant="soft" size="sm"><Link href="/app/settings">Settings</Link></Button>
            <Button
              size="sm"
              onClick={async () => {
                const result = await retryReview(review.id);
                if (result.ok) router.refresh();
                else toast.error(result.error);
              }}
            >
              Try again
            </Button>
          </div>
        </div>
      )}

      {!desktop && <TabBar tabs={tabs} current={current} onChoose={choose} className="sticky top-[4.75rem] z-20 mb-4" />}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_26.5rem]">
        {(desktop || current === "document") && (
          <main className="min-w-0">
            <article className="sheet relative overflow-hidden rounded-[1.75rem] px-5 py-8 sm:px-12 sm:py-12">
              {running && <div className="scan" aria-hidden />}
              <div className="mx-auto max-w-[42rem]">
                <DocumentView
                  content={review.content}
                  claims={claims}
                  scores={plan.scores}
                  picks={picks}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  focus={!running && claims.length > 0}
                  fresh={running}
                />
              </div>
            </article>
            {dock}
          </main>
        )}

        {desktop ? (
          <aside className="glass sticky top-[5.5rem] flex max-h-[calc(100dvh-7rem)] flex-col overflow-hidden rounded-[1.75rem]">
            <div className="border-b border-line p-2">
              {selected ? (
                <div className="flex h-11 items-center justify-between">
                  <Button variant="ghost" size="sm" className="gap-1 pl-1.5" onClick={() => setSelectedId(null)}>
                    <ChevronLeft className="size-5" aria-hidden /> Back
                  </Button>
                  <Stepper step={step} />
                </div>
              ) : (
                <TabBar tabs={tabs} current={current} onChoose={choose} bare />
              )}
            </div>
            <div className="scrollbar-slim grow overflow-y-auto overscroll-contain p-5">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={selected ? `claim-${selected.id}` : current}
                  initial={{ opacity: 0, x: selected ? 16 : 0, y: selected ? 0 : 8 }}
                  animate={{ opacity: 1, x: 0, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                >
                  {claimCard || view(current)}
                </motion.div>
              </AnimatePresence>
            </div>
          </aside>
        ) : (
          <>
            {current !== "document" && <div className="glass rounded-[1.75rem] p-5">{view(current)}</div>}
            <Dialog
              open={selected !== null}
              onOpenChange={(open) => !open && setSelectedId(null)}
              title={selected?.statement ?? "Claim"}
              hideTitle
              sheet
            >
              <div className="-mt-3 mb-3 flex">
                <Stepper step={step} />
              </div>
              {claimCard}
            </Dialog>
          </>
        )}
      </div>

      <SignOff
        open={signing}
        onOpenChange={setSigning}
        reviewId={review.id}
        viewerName={viewerName}
        claims={claims}
        picks={plan.picks}
      />
    </div>
  );
}

function Stepper({ step }: { step: (by: number) => void }) {
  return (
    <div className="flex gap-1">
      <Button variant="ghost" size="icon" aria-label="Previous claim" title="Previous (K)" onClick={() => step(-1)}>
        <ChevronLeft className="size-5" aria-hidden />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Next claim" title="Next (J)" onClick={() => step(1)}>
        <ChevronRight className="size-5" aria-hidden />
      </Button>
    </div>
  );
}

function TabBar({
  tabs, current, onChoose, bare, className,
}: {
  tabs: { value: Tab; label: string; icon: typeof FileText; count?: number }[];
  current: Tab;
  onChoose: (tab: Tab) => void;
  bare?: boolean;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label="Review sections"
      className={cn("scrollbar-none flex overflow-x-auto", bare ? "" : "glass-strong rounded-2xl p-1", className)}
    >
      {tabs.map(({ value, label, icon: Icon, count }) => {
        const on = value === current;
        return (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChoose(value)}
            className={cn(
              "relative flex h-11 grow items-center justify-center gap-1.5 rounded-xl px-2.5 text-sm font-medium whitespace-nowrap transition-colors",
              on ? "text-ink" : "text-ink-2 hover:text-ink",
            )}
          >
            {on && (
              <motion.span
                layoutId={bare ? "tab-desktop" : "tab-mobile"}
                className="absolute inset-0 rounded-xl bg-paper shadow-[0_0_0_1px_var(--line),0_4px_12px_-6px_rgb(var(--shadow)/0.35)]"
              />
            )}
            <Icon className="relative size-4 max-sm:hidden" aria-hidden />
            <span className="relative">{label}</span>
            {Boolean(count) && (
              <span className="relative grid h-5 min-w-5 place-items-center rounded-full bg-button px-1.5 text-xs text-on-button tabular-nums">
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** What the author sees before sending: the cost to the reader, and a shorter version. */
function ShortVersion({ live, wordCount, running }: { live: LiveReview; wordCount: number; running: boolean }) {
  const cost = readerCost(wordCount, live.claims);
  const open = live.claims.filter((c) => c.verdict !== "supported" && c.verdict !== "pending").length;
  if (running) {
    return <ProgressCard progress={live.progress} mode="preflight" hasSources />;
  }
  return (
    <div>
      <h2 className="font-serif text-2xl leading-snug tracking-[-0.01em]">
        This would cost your reader {cost.minutes} {cost.minutes === 1 ? "minute" : "minutes"}.
      </h2>
      <p className="mt-2 text-ink-2">
        {open === 0
          ? "Every claim is backed by your sources."
          : `${open} ${open === 1 ? "claim isn’t" : "claims aren’t"} fully backed yet. Fix those, or send the shorter version below.`}
      </p>
      {live.onePager && (
        <>
          <div className="sheet mt-5 rounded-2xl p-5 text-[0.95rem]">
            <DocumentView
              content={live.onePager}
              claims={[]}
              scores={new Map()}
              picks={new Set()}
              selectedId={null}
              onSelect={() => {}}
              focus={false}
              compact
            />
          </div>
          <Button
            variant="soft"
            className="mt-3"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(live.onePager!);
                toast.success("One-page version copied");
              } catch {
                toast.error("Your browser blocked copying. Select the text instead.");
              }
            }}
          >
            <Copy className="size-4.5" aria-hidden /> Copy
          </Button>
        </>
      )}
    </div>
  );
}
